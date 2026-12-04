import * as THREE from 'three';
import { VRM, VRMHumanBoneName } from '@pixiv/three-vrm';
import {
  VRMAnimation,
  VRMLookAtQuaternionProxy,
  createVRMAnimationClip,
} from '@pixiv/three-vrm-animation';
import type { AgentAnimState } from '@/data/roster';
import type { LoadedAvatar } from './avatar-adapter';

interface BoneEuler {
  x?: number;
  y?: number;
  z?: number;
}

type PoseMap = Partial<Record<VRMHumanBoneName, BoneEuler>>;

const tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const tmpQuat = new THREE.Quaternion();

/**
 * Smooth humanoid skeletal motion engine driving VRM 0.x / 1.0 normalized bones
 * (plus optional .vrma animation clips and Style 2 GLB AnimationMixer clips).
 * Uses right-handed normalized VRM axes (+Y up, +Z forward, +X left) with
 * exponential quaternion damping so all state transitions cross-fade smoothly.
 */
export class HumanoidAgentAnimator {
  private avatar: LoadedAvatar;
  private state: AgentAnimState;
  private phaseOffset: number;
  private elapsed = 0;
  private blinkTimer = 2.4;
  private vrmaAction: THREE.AnimationAction | null = null;
  private glbAction: THREE.AnimationAction | null = null;
  private isSelected = false;
  private hipBaseY = 0.92;

  constructor(
    avatar: LoadedAvatar,
    initialState: AgentAnimState,
    phaseOffset: number,
    idleVrma: VRMAnimation | null
  ) {
    this.avatar = avatar;
    this.state = initialState;
    this.phaseOffset = phaseOffset;

    if (avatar.vrm) {
      const hips = avatar.vrm.humanoid.getNormalizedBoneNode('hips');
      if (hips && hips.position.y > 0.2) {
        this.hipBaseY = hips.position.y;
      }
      if (idleVrma && avatar.mixer) {
        if (avatar.vrm.lookAt && !avatar.vrm.scene.getObjectByName('lookAtQuaternionProxy')) {
          const proxy = new VRMLookAtQuaternionProxy(avatar.vrm.lookAt);
          proxy.name = 'lookAtQuaternionProxy';
          avatar.vrm.scene.add(proxy);
        }
        const clip = createVRMAnimationClip(idleVrma, avatar.vrm);
        this.vrmaAction = avatar.mixer.clipAction(clip);
        this.vrmaAction.setLoop(THREE.LoopRepeat, Infinity);
      }
    } else if (avatar.mixer && avatar.clips.length > 0) {
      this.glbAction = avatar.mixer.clipAction(avatar.clips[0]);
      this.glbAction.play();
    }
  }

  public setState(next: AgentAnimState): void {
    this.state = next;
  }

  public setSelected(selected: boolean): void {
    this.isSelected = selected;
  }

  public attachCustomVrma(vrma: VRMAnimation): void {
    if (!this.avatar.vrm || !this.avatar.mixer) return;
    if (this.vrmaAction) {
      this.vrmaAction.stop();
    }
    const clip = createVRMAnimationClip(vrma, this.avatar.vrm);
    this.vrmaAction = this.avatar.mixer.clipAction(clip);
    this.vrmaAction.reset().play();
  }

  public update(dt: number, reducedMotion: boolean): void {
    const safeDt = Math.min(dt, 0.05);
    this.elapsed += reducedMotion ? safeDt * 0.2 : safeDt;
    const t = this.elapsed + this.phaseOffset;

    if (!this.avatar.vrm) {
      // Style 2 GLB path: drive embedded Mixamo/Blender skeletal clip + subtle breathing
      if (this.avatar.mixer) {
        this.avatar.mixer.update(reducedMotion ? safeDt * 0.2 : safeDt);
      }
      if (!this.glbAction) {
        this.avatar.root.position.y = Math.sin(t * 2.0) * 0.008;
      }
      return;
    }

    const vrm = this.avatar.vrm;
    const useVrmaIdle =
      this.state === 'IDLE' && this.vrmaAction !== null && !reducedMotion;

    if (useVrmaIdle && this.avatar.mixer && this.vrmaAction) {
      if (!this.vrmaAction.isRunning()) {
        this.vrmaAction.reset().fadeIn(0.35).play();
      }
      this.avatar.mixer.update(safeDt);
    } else {
      if (this.vrmaAction && this.vrmaAction.isRunning()) {
        this.vrmaAction.fadeOut(0.25);
        this.avatar.mixer?.update(safeDt);
        if (this.vrmaAction.getEffectiveWeight() < 0.02) {
          this.vrmaAction.stop();
        }
      }
      this.applySmoothHumanoidPose(vrm, t, safeDt);
    }

    this.updateFacialExpressions(vrm, safeDt);
    vrm.update(safeDt);
  }

  private applySmoothHumanoidPose(vrm: VRM, t: number, dt: number): void {
    const blend = 1 - Math.exp(-9.5 * dt);
    const breath = Math.sin(t * 2.1) * 0.025;
    const pose: PoseMap = {};
    let hipOffsetY = 0;

    if (this.state === 'WORKING') {
      // Ergonomic seated typing posture with forearms/hands lifted onto mechanical keyboard
      const typeL = Math.sin(t * 11.5) * 0.045;
      const typeR = Math.sin(t * 11.5 + 2.3) * 0.045;
      const scanMonitor = Math.sin(t * 0.9) * 0.14;
      hipOffsetY = -0.3;

      pose.hips = { x: 0.04, y: 0, z: 0 };
      pose.spine = { x: 0.1 + breath * 0.5, y: 0, z: 0 };
      pose.chest = { x: 0.07 + breath, y: 0, z: 0 };
      pose.neck = { x: 0.06, y: scanMonitor * 0.5, z: 0 };
      pose.head = { x: 0.04, y: scanMonitor * 0.6, z: Math.sin(t * 0.7) * 0.025 };

      // Arms pitched forward above desk height (0.76m), elbows bent naturally inward over keyboard
      pose.leftUpperArm = { x: -0.92 + typeL * 0.3, y: 0.22, z: -1.18 };
      pose.leftLowerArm = { x: -0.25, y: -0.95 + typeL, z: 0.15 };
      pose.leftHand = { x: 0.08 + typeL * 1.4, y: 0, z: -0.06 };

      pose.rightUpperArm = { x: -0.92 + typeR * 0.3, y: -0.22, z: 1.18 };
      pose.rightLowerArm = { x: -0.25, y: 0.95 + typeR, z: -0.15 };
      pose.rightHand = { x: 0.08 + typeR * 1.4, y: 0, z: 0.06 };

      // Seated thighs forward (-X), knees bent down (+X)
      pose.leftUpperLeg = { x: -1.48, y: 0.05, z: -0.05 };
      pose.leftLowerLeg = { x: 1.48, y: 0, z: 0 };
      pose.leftFoot = { x: 0.04, y: 0, z: 0 };

      pose.rightUpperLeg = { x: -1.48, y: -0.05, z: 0.05 };
      pose.rightLowerLeg = { x: 1.48, y: 0, z: 0 };
      pose.rightFoot = { x: 0.04, y: 0, z: 0 };
    } else if (this.state === 'WALKING_HANDOFF') {
      // Natural bipedal human walk gait (pelvis bounce, counter-rotation, knee bend)
      const stride = t * 5.2;
      const sinS = Math.sin(stride);
      const cosS = Math.cos(stride);
      const bob = Math.abs(sinS) * 0.035;
      hipOffsetY = bob - 0.015;

      pose.hips = { x: 0.04, y: sinS * 0.12, z: -sinS * 0.04 };
      pose.spine = { x: 0.05, y: -sinS * 0.09, z: sinS * 0.03 };
      pose.chest = { x: 0.03 + breath, y: -sinS * 0.08, z: 0 };
      pose.neck = { x: -0.03, y: 0, z: 0 };
      pose.head = { x: -0.02, y: Math.sin(t * 1.1) * 0.07, z: 0 };

      // Left arm swings naturally opposite left leg; right arm carries holographic brief
      pose.leftUpperArm = { x: sinS * 0.42 - 0.06, y: 0, z: -1.28 };
      pose.leftLowerArm = { x: 0, y: -0.26 - Math.max(0, -sinS) * 0.35, z: 0 };

      pose.rightUpperArm = { x: -0.52 - sinS * 0.08, y: -0.18, z: 1.24 };
      pose.rightLowerArm = { x: 0, y: 1.12, z: 0 };

      const leftLegPitch = -sinS * 0.42;
      const rightLegPitch = sinS * 0.42;
      pose.leftUpperLeg = { x: leftLegPitch, y: 0, z: -0.02 };
      pose.leftLowerLeg = { x: Math.max(0.06, cosS * 0.58 + 0.16), y: 0, z: 0 };
      pose.leftFoot = { x: -leftLegPitch * 0.25, y: 0, z: 0 };

      pose.rightUpperLeg = { x: rightLegPitch, y: 0, z: 0.02 };
      pose.rightLowerLeg = {
        x: Math.max(0.06, -cosS * 0.58 + 0.16),
        y: 0,
        z: 0,
      };
      pose.rightFoot = { x: -rightLegPitch * 0.25, y: 0, z: 0 };
    } else if (this.state === 'REVIEWING' || this.state === 'THINKING') {
      // Attentive inspection stance: right hand gently raised to chin, thoughtful nod
      const nod = Math.sin(t * 1.6) * 0.07;
      const sway = Math.sin(t * 0.85) * 0.03;

      pose.hips = { x: 0, y: sway, z: sway * 0.5 };
      pose.spine = { x: 0.03 + breath * 0.5, y: -sway * 0.5, z: 0 };
      pose.chest = { x: 0.02 + breath, y: 0, z: 0 };
      pose.neck = { x: 0.04 + nod * 0.5, y: Math.sin(t * 0.7) * 0.12, z: 0 };
      pose.head = { x: 0.04 + nod, y: Math.sin(t * 0.7) * 0.1, z: 0.04 };

      // Left arm folded across torso supporting right elbow
      pose.leftUpperArm = { x: -0.36, y: 0.35, z: -1.24 };
      pose.leftLowerArm = { x: 0, y: -1.28, z: 0 };

      // Right hand thoughtfully studying holographic telemetry
      pose.rightUpperArm = { x: -0.78, y: -0.25, z: 1.18 };
      pose.rightLowerArm = { x: 0, y: 1.55 + Math.sin(t * 1.4) * 0.06, z: 0 };

      pose.leftUpperLeg = { x: -0.04, y: 0.06, z: -0.04 };
      pose.leftLowerLeg = { x: 0.05, y: 0, z: 0 };
      pose.rightUpperLeg = { x: 0.03, y: -0.06, z: 0.04 };
      pose.rightLowerLeg = { x: 0.04, y: 0, z: 0 };
    } else if (this.state === 'WAITING_APPROVAL') {
      // Polite raised right hand requesting Founder sign-off at Glass Boardroom
      const wave = Math.sin(t * 3.1) * 0.09;

      pose.hips = { x: 0, y: 0.05, z: 0 };
      pose.spine = { x: -0.02 + breath * 0.5, y: 0, z: 0 };
      pose.chest = { x: -0.02 + breath, y: 0, z: 0 };
      pose.neck = { x: -0.04, y: Math.sin(t * 1.2) * 0.1, z: 0 };
      pose.head = { x: -0.02, y: Math.sin(t * 1.2) * 0.08, z: 0.03 };

      pose.leftUpperArm = { x: -0.08, y: 0.05, z: -1.32 };
      pose.leftLowerArm = { x: 0, y: -0.24, z: 0 };

      // Raised right arm cleanly above shoulder height
      pose.rightUpperArm = { x: -2.25 + wave * 0.4, y: -0.15, z: 1.02 + wave };
      pose.rightLowerArm = { x: 0, y: 0.45 + wave * 0.8, z: 0 };

      pose.leftUpperLeg = { x: -0.02, y: 0.04, z: -0.03 };
      pose.leftLowerLeg = { x: 0.03, y: 0, z: 0 };
      pose.rightUpperLeg = { x: 0.02, y: -0.04, z: 0.03 };
      pose.rightLowerLeg = { x: 0.03, y: 0, z: 0 };
    } else if (this.state === 'CELEBRATING') {
      // Warm satisfied posture + gentle dual-hand welcome/approve gesture
      const bounce = Math.sin(t * 3.6) * 0.035;
      hipOffsetY = bounce;

      pose.hips = { x: 0, y: Math.sin(t * 1.8) * 0.08, z: 0 };
      pose.spine = { x: -0.03 + breath, y: 0, z: 0 };
      pose.chest = { x: -0.02 + breath, y: 0, z: 0 };
      pose.head = { x: Math.sin(t * 3.6) * 0.07, y: 0, z: Math.sin(t * 1.8) * 0.05 };

      pose.leftUpperArm = { x: -0.85, y: 0.25, z: -1.08 };
      pose.leftLowerArm = { x: 0, y: -1.15 + bounce * 3, z: 0 };

      pose.rightUpperArm = { x: -0.85, y: -0.25, z: 1.08 };
      pose.rightLowerArm = { x: 0, y: 1.15 - bounce * 3, z: 0 };

      pose.leftUpperLeg = { x: -0.02, y: 0.05, z: -0.04 };
      pose.leftLowerLeg = { x: 0.03, y: 0, z: 0 };
      pose.rightUpperLeg = { x: -0.02, y: -0.05, z: 0.04 };
      pose.rightLowerLeg = { x: 0.03, y: 0, z: 0 };
    } else {
      // Relaxed standing IDLE (natural weight shift, breathing, soft A-pose arms)
      const shift = Math.sin(t * 0.9) * 0.035;
      const lookY = Math.sin(t * 0.65) * 0.16;

      pose.hips = { x: 0, y: shift, z: shift * 0.45 };
      pose.spine = { x: breath * 0.6, y: -shift * 0.4, z: -shift * 0.2 };
      pose.chest = { x: breath, y: 0, z: 0 };
      pose.neck = { x: 0.02, y: lookY * 0.5, z: 0 };
      pose.head = { x: 0.01, y: lookY * 0.6, z: Math.sin(t * 0.55) * 0.03 };

      pose.leftUpperArm = { x: -0.06, y: 0.05, z: -1.32 - breath * 0.5 };
      pose.leftLowerArm = { x: 0, y: -0.2, z: 0 };

      pose.rightUpperArm = { x: -0.06, y: -0.05, z: 1.32 + breath * 0.5 };
      pose.rightLowerArm = { x: 0, y: 0.2, z: 0 };

      pose.leftUpperLeg = { x: -0.02, y: 0.04, z: -0.03 };
      pose.leftLowerLeg = { x: 0.03, y: 0, z: 0 };
      pose.rightUpperLeg = { x: 0.02, y: -0.04, z: 0.03 };
      pose.rightLowerLeg = { x: 0.03, y: 0, z: 0 };
    }

    // Smoothly slerp every normalized bone toward target pose
    const managedBones: VRMHumanBoneName[] = [
      'hips',
      'spine',
      'chest',
      'neck',
      'head',
      'leftUpperArm',
      'leftLowerArm',
      'leftHand',
      'rightUpperArm',
      'rightLowerArm',
      'rightHand',
      'leftUpperLeg',
      'leftLowerLeg',
      'leftFoot',
      'rightUpperLeg',
      'rightLowerLeg',
      'rightFoot',
    ];

    for (const boneName of managedBones) {
      const node = vrm.humanoid.getNormalizedBoneNode(boneName);
      if (!node) continue;
      const target = pose[boneName];
      tmpEuler.set(target?.x ?? 0, target?.y ?? 0, target?.z ?? 0, 'XYZ');
      tmpQuat.setFromEuler(tmpEuler);
      node.quaternion.slerp(tmpQuat, blend);
    }

    const hipsNode = vrm.humanoid.getNormalizedBoneNode('hips');
    if (hipsNode) {
      const targetHipY = this.hipBaseY + hipOffsetY;
      hipsNode.position.y = THREE.MathUtils.lerp(
        hipsNode.position.y,
        targetHipY,
        blend
      );
    }
  }

  private updateFacialExpressions(vrm: VRM, dt: number): void {
    const expr = vrm.expressionManager;
    if (!expr) return;

    // Natural eye blink every 3.2 - 5.2 seconds
    this.blinkTimer -= dt;
    let blinkWeight = 0;
    if (this.blinkTimer <= 0) {
      if (this.blinkTimer > -0.14) {
        blinkWeight = Math.sin(((-this.blinkTimer) / 0.14) * Math.PI);
      } else {
        this.blinkTimer = 3.0 + ((this.phaseOffset * 1.7 + this.elapsed) % 2.2);
      }
    }
    expr.setValue('blink', blinkWeight);

    const happyTarget =
      this.state === 'CELEBRATING' ? 0.75 : this.isSelected ? 0.35 : 0.08;
    const relaxedTarget =
      this.state === 'WORKING' || this.state === 'IDLE' ? 0.2 : 0;
    const surprisedTarget = this.state === 'WAITING_APPROVAL' ? 0.3 : 0;

    expr.setValue('happy', happyTarget);
    expr.setValue('relaxed', relaxedTarget);
    expr.setValue('surprised', surprisedTarget);
  }
}
