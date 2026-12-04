import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import {
  VRMAnimation,
  VRMAnimationLoaderPlugin,
} from '@pixiv/three-vrm-animation';

export type LoadedAvatarKind = 'vrm' | 'glb';

export interface LoadedAvatar {
  kind: LoadedAvatarKind;
  root: THREE.Group;
  vrm: VRM | null;
  mixer: THREE.AnimationMixer | null;
  clips: THREE.AnimationClip[];
  sourceUrl: string;
  isBlobUrl: boolean;
}

let sharedLoader: GLTFLoader | null = null;
let sharedDraco: DRACOLoader | null = null;

function getLoader(): GLTFLoader {
  if (sharedLoader) return sharedLoader;

  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath(
    'https://www.gstatic.com/draco/versioned/decoders/1.5.7/'
  );
  loader.setDRACOLoader(draco);
  loader.register((parser) => new VRMLoaderPlugin(parser));
  loader.register((parser) => new VRMAnimationLoaderPlugin(parser));

  sharedDraco = draco;
  sharedLoader = loader;
  return loader;
}

/**
 * Loads either a Style 1 VRM 0.x/1.0 avatar (.vrm) or a Style 2 Semi-Realistic GLB (.glb)
 * under one unified Swappable Avatar Adapter interface.
 */
export async function loadAgentAvatar(
  url: string,
  options?: { isBlobUrl?: boolean; hintExt?: 'vrm' | 'glb' }
): Promise<LoadedAvatar> {
  const loader = getLoader();
  const gltf = await loader.loadAsync(url);
  const vrm = (gltf.userData?.vrm as VRM | undefined) ?? null;

  const wrapper = new THREE.Group();
  wrapper.name = 'AgentAvatarRoot';

  if (vrm) {
    // Normalize VRM 0.x facing direction (+Z forward) and optimize draw calls
    VRMUtils.removeUnnecessaryVertices(gltf.scene);
    VRMUtils.combineSkeletons(gltf.scene);
    VRMUtils.rotateVRM0(vrm);

    vrm.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      }
    });

    // Normalize feet cleanly onto Y = 0
    vrm.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(vrm.scene);
    if (Number.isFinite(box.min.y)) {
      vrm.scene.position.y -= box.min.y;
    }

    wrapper.add(vrm.scene);

    return {
      kind: 'vrm',
      root: wrapper,
      vrm,
      mixer: new THREE.AnimationMixer(vrm.scene),
      clips: gltf.animations ?? [],
      sourceUrl: url,
      isBlobUrl: Boolean(options?.isBlobUrl),
    };
  }

  // Style 2 fallback/swap path: standard rigged GLB (Blender MPFB2 / Mixamo / TRELLIS)
  const model = gltf.scene;
  model.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  // Normalize height to ~1.68m human scale and ground feet at Y = 0
  model.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawHeight = rawBox.max.y - rawBox.min.y;
  if (rawHeight > 0.05 && (rawHeight < 1.1 || rawHeight > 2.2)) {
    const scale = 1.66 / rawHeight;
    model.scale.setScalar(scale);
  }
  model.updateMatrixWorld(true);
  const groundedBox = new THREE.Box3().setFromObject(model);
  if (Number.isFinite(groundedBox.min.y)) {
    model.position.y -= groundedBox.min.y;
  }

  wrapper.add(model);
  const mixer = new THREE.AnimationMixer(model);

  return {
    kind: options?.hintExt === 'vrm' ? 'vrm' : 'glb',
    root: wrapper,
    vrm: null,
    mixer,
    clips: gltf.animations ?? [],
    sourceUrl: url,
    isBlobUrl: Boolean(options?.isBlobUrl),
  };
}

export async function loadVrmAnimationAsset(
  url: string
): Promise<VRMAnimation | null> {
  const loader = getLoader();
  try {
    const gltf = await loader.loadAsync(url);
    const animations = gltf.userData?.vrmAnimations as
      | VRMAnimation[]
      | undefined;
    return animations && animations.length > 0 ? animations[0] : null;
  } catch {
    return null;
  }
}

/**
 * Releases all WebGL buffers, textures, and blob URLs when swapping skins or unmounting.
 */
export function disposeAvatarAsset(avatar: LoadedAvatar): void {
  if (avatar.mixer) {
    avatar.mixer.stopAllAction();
  }

  avatar.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const materials = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];
      for (const mat of materials) {
        if (!mat) continue;
        for (const value of Object.values(mat)) {
          if (value instanceof THREE.Texture) {
            value.dispose();
          }
        }
        mat.dispose();
      }
    }
  });

  if (avatar.isBlobUrl && avatar.sourceUrl.startsWith('blob:')) {
    URL.revokeObjectURL(avatar.sourceUrl);
  }
}

export function disposeSharedDraco(): void {
  if (sharedDraco) {
    sharedDraco.dispose();
    sharedDraco = null;
    sharedLoader = null;
  }
}
