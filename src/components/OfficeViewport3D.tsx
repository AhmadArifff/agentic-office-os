'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { VRMAnimation } from '@pixiv/three-vrm-animation';
import {
  AgentAnimState,
  HERO_AGENTS,
  HeroAgentConfig,
  OVERVIEW_CAMERA,
  ROOM_ZONES,
  RoomZoneId,
} from '@/data/roster';
import {
  LoadedAvatar,
  disposeAvatarAsset,
  loadAgentAvatar,
  loadVrmAnimationAsset,
} from '@/lib/avatar-adapter';
import { HumanoidAgentAnimator } from '@/lib/vrm-animator';
import {
  BuiltOfficeEnvironment,
  KanbanWallSnapshot,
  LightingPreset,
  buildFuturisticOffice,
} from '@/lib/office-scene';
import {
  FLOOR_BOUNDS,
  PlacedOfficeProp,
  snapToOfficeGrid,
} from '@/data/office-props';
import { NpcAutopilotCoordinator } from '@/lib/npc-autopilot';

export interface ActiveWalkCommand {
  agentId: string;
  waypoints: [number, number, number][];
  endFacingY: number;
  carryOrb: boolean;
  seq: number;
}

interface OfficeViewport3DProps {
  selectedAgentId: string;
  onSelectAgent: (agentId: string) => void;
  agentStates: Record<string, AgentAnimState>;
  customAvatarUrls: Record<string, { url: string; ext: 'vrm' | 'glb' }>;
  customDisplayNames?: Record<string, string>;
  customVrmaUrl: string | null;
  cameraFocus: { kind: 'overview' | 'zone' | 'agent'; id: string; seq: number };
  lightingPreset: LightingPreset;
  oodaStage: string;
  reworkCount: number;
  kanbanSnapshot: KanbanWallSnapshot;
  activeWalk: ActiveWalkCommand | null;
  onWalkComplete?: (agentId: string, seq: number) => void;
  buildMode?: boolean;
  placedProps?: PlacedOfficeProp[];
  selectedPropId?: string | null;
  onPlaceProp?: (x: number, z: number) => void;
  onSelectProp?: (propId: string | null) => void;
  autopilotActive?: boolean;
  manualPoseNotice?: { agentId: string; state: AgentAnimState; seq: number } | null;
  onNpcActivityUpdate?: (update: {
    states?: Record<string, AgentAnimState>;
    labels?: Record<string, string>;
    log?: {
      agentName: string;
      text: string;
      tone: 'info' | 'build' | 'qa' | 'alert';
    } | null;
  }) => void;
}

interface ScreenBadge {
  id: string;
  name: string;
  roleId: string;
  state: AgentAnimState;
  activityLabel: string;
  accentHex: string;
  x: number;
  y: number;
  visible: boolean;
}

interface RuntimeAgent {
  config: HeroAgentConfig;
  container: THREE.Group;
  selectRing: THREE.Mesh;
  avatar: LoadedAvatar | null;
  animator: HumanoidAgentAnimator | null;
  loadedUrl: string;
  walkQueue: THREE.Vector3[];
  walkEndFacingY: number;
  walkSeq: number;
  walkMode: 'ooda' | 'npc';
  carryingOrb: boolean;
  targetPos: THREE.Vector3;
  targetYaw: number;
  npcAnchorPos: THREE.Vector3 | null;
  npcAnchorYaw: number | null;
  localNpcState: AgentAnimState | null;
  activityLabel: string;
}

export function OfficeViewport3D({
  selectedAgentId,
  onSelectAgent,
  agentStates,
  customAvatarUrls,
  customDisplayNames = {},
  customVrmaUrl,
  cameraFocus,
  lightingPreset,
  oodaStage,
  reworkCount,
  kanbanSnapshot,
  activeWalk,
  onWalkComplete,
  buildMode = false,
  placedProps = [],
  selectedPropId = null,
  onPlaceProp,
  onSelectProp,
  autopilotActive = true,
  manualPoseNotice = null,
  onNpcActivityUpdate,
}: OfficeViewport3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [loadedCount, setLoadedCount] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [badges, setBadges] = useState<ScreenBadge[]>([]);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const officeRef = useRef<BuiltOfficeEnvironment | null>(null);
  const agentsRef = useRef<Record<string, RuntimeAgent>>({});
  const idleVrmaRef = useRef<VRMAnimation | null>(null);
  const camGoalRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    active: boolean;
  }>({
    pos: new THREE.Vector3(...OVERVIEW_CAMERA.pos),
    target: new THREE.Vector3(...OVERVIEW_CAMERA.target),
    active: false,
  });

  const selectedAgentRef = useRef(selectedAgentId);
  selectedAgentRef.current = selectedAgentId;

  const agentStatesRef = useRef(agentStates);
  agentStatesRef.current = agentStates;

  const onSelectAgentRef = useRef(onSelectAgent);
  onSelectAgentRef.current = onSelectAgent;

  const onWalkCompleteRef = useRef(onWalkComplete);
  onWalkCompleteRef.current = onWalkComplete;

  const oodaStageRef = useRef(oodaStage);
  oodaStageRef.current = oodaStage;

  const reworkCountRef = useRef(reworkCount);
  reworkCountRef.current = reworkCount;

  const buildModeRef = useRef(buildMode);
  buildModeRef.current = buildMode;

  const onPlacePropRef = useRef(onPlaceProp);
  onPlacePropRef.current = onPlaceProp;

  const onSelectPropRef = useRef(onSelectProp);
  onSelectPropRef.current = onSelectProp;

  const autopilotActiveRef = useRef(autopilotActive);
  autopilotActiveRef.current = autopilotActive;

  const onNpcActivityUpdateRef = useRef(onNpcActivityUpdate);
  onNpcActivityUpdateRef.current = onNpcActivityUpdate;

  const customDisplayNamesRef = useRef(customDisplayNames);
  customDisplayNamesRef.current = customDisplayNames;

  const npcBrainRef = useRef<NpcAutopilotCoordinator | null>(null);
  if (!npcBrainRef.current) {
    npcBrainRef.current = new NpcAutopilotCoordinator();
  }

  const loadedCountRef = useRef(0);

  // 1. Mount Three.js WebGL Scene, Office Architecture, & Load 4 Smooth VRM Hero Avatars
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let cancelled = false;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 640;

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 120);
    camera.position.set(...OVERVIEW_CAMERA.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...OVERVIEW_CAMERA.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.minDistance = 2.8;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minPolarAngle = 0.2;
    controls.update();

    const stopCameraGlide = () => {
      camGoalRef.current.active = false;
    };
    controls.addEventListener('start', stopCameraGlide);

    const office = buildFuturisticOffice(scene);
    officeRef.current = office;

    // Create 4 runtime agent anchors with selection rings
    const runtimeMap: Record<string, RuntimeAgent> = {};
    HERO_AGENTS.forEach((cfg) => {
      const group = new THREE.Group();
      group.name = `AgentAnchor_${cfg.id}`;
      group.userData.agentId = cfg.id;

      const startPos =
        cfg.initialState === 'WORKING' ? cfg.deskPosition : cfg.standPosition;
      const startYaw =
        cfg.initialState === 'WORKING' ? cfg.deskFacingY : cfg.standFacingY;

      group.position.set(...startPos);
      group.rotation.y = startYaw;

      const ringGeo = new THREE.RingGeometry(0.42, 0.52, 36);
      const ringMat = new THREE.MeshBasicMaterial({
        color: cfg.accentHex,
        transparent: true,
        opacity: cfg.id === selectedAgentRef.current ? 0.85 : 0.2,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.02;
      group.add(ring);

      scene.add(group);

      const initLabel =
        npcBrainRef.current?.getMemory(cfg.id)?.activityLabel ?? '';

      runtimeMap[cfg.id] = {
        config: cfg,
        container: group,
        selectRing: ring,
        avatar: null,
        animator: null,
        loadedUrl: '',
        walkQueue: [],
        walkEndFacingY: startYaw,
        walkSeq: -1,
        walkMode: 'ooda',
        carryingOrb: false,
        targetPos: new THREE.Vector3(...startPos),
        targetYaw: startYaw,
        npcAnchorPos: null,
        npcAnchorYaw: null,
        localNpcState: null,
        activityLabel: initLabel,
      };
    });
    agentsRef.current = runtimeMap;

    // Async load shared official VRMA idle clip + 4 smooth VRM human avatars
    (async () => {
      const idleVrma = await loadVrmAnimationAsset('/avatars/idle_loop.vrma');
      if (cancelled) return;
      idleVrmaRef.current = idleVrma;

      let count = 0;
      await Promise.all(
        HERO_AGENTS.map(async (cfg, idx) => {
          try {
            const loaded = await loadAgentAvatar(cfg.defaultVrmUrl);
            if (cancelled) {
              disposeAvatarAsset(loaded);
              return;
            }
            const rt = runtimeMap[cfg.id];
            loaded.root.traverse((obj) => {
              obj.userData.agentId = cfg.id;
            });
            rt.avatar = loaded;
            rt.loadedUrl = cfg.defaultVrmUrl;
            rt.container.add(loaded.root);
            rt.animator = new HumanoidAgentAnimator(
              loaded,
              agentStatesRef.current[cfg.id] ?? cfg.initialState,
              idx * 1.45,
              idleVrma
            );
            rt.animator.setSelected(cfg.id === selectedAgentRef.current);
            count += 1;
            loadedCountRef.current = count;
            if (!cancelled) setLoadedCount(count);
          } catch (err) {
            if (!cancelled) {
              setLoadError(
                `Gagal memuat ${cfg.name} (${cfg.defaultVrmUrl}): ${
                  err instanceof Error ? err.message : String(err)
                }`
              );
            }
          }
        })
      );
    })();

    // Precision click raycasting on VRM characters & Room Builder floor/props
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPoint = new THREE.Vector3();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!buildModeRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        const inside =
          hitPoint.x >= FLOOR_BOUNDS.minX &&
          hitPoint.x <= FLOOR_BOUNDS.maxX &&
          hitPoint.z >= FLOOR_BOUNDS.minZ &&
          hitPoint.z <= FLOOR_BOUNDS.maxZ;
        if (inside) {
          const sx = snapToOfficeGrid(
            hitPoint.x,
            FLOOR_BOUNDS.minX,
            FLOOR_BOUNDS.maxX
          );
          const sz = snapToOfficeGrid(
            hitPoint.z,
            FLOOR_BOUNDS.minZ,
            FLOOR_BOUNDS.maxZ
          );
          office.buildGhostRing.position.set(sx, 0.036, sz);
          office.buildGhostRing.visible = true;
          return;
        }
      }
      office.buildGhostRing.visible = false;
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      if (buildModeRef.current) {
        const propHits = raycaster.intersectObjects(
          office.customPropsGroup.children,
          true
        );
        if (propHits.length > 0) {
          let obj: THREE.Object3D | null = propHits[0].object;
          while (obj) {
            if (typeof obj.userData?.customPropId === 'string') {
              onSelectPropRef.current?.(obj.userData.customPropId);
              return;
            }
            obj = obj.parent;
          }
        }

        if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
          const inside =
            hitPoint.x >= FLOOR_BOUNDS.minX &&
            hitPoint.x <= FLOOR_BOUNDS.maxX &&
            hitPoint.z >= FLOOR_BOUNDS.minZ &&
            hitPoint.z <= FLOOR_BOUNDS.maxZ;
          if (inside) {
            const sx = snapToOfficeGrid(
              hitPoint.x,
              FLOOR_BOUNDS.minX,
              FLOOR_BOUNDS.maxX
            );
            const sz = snapToOfficeGrid(
              hitPoint.z,
              FLOOR_BOUNDS.minZ,
              FLOOR_BOUNDS.maxZ
            );
            onPlacePropRef.current?.(sx, sz);
          }
        }
        return;
      }

      const pickTargets = Object.values(runtimeMap).map((rt) => rt.container);
      const hits = raycaster.intersectObjects(pickTargets, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj) {
          if (typeof obj.userData?.agentId === 'string') {
            onSelectAgentRef.current(obj.userData.agentId);
            break;
          }
          obj = obj.parent;
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Main 60fps animation & 2D nameplate projection loop (performance.now avoids THREE.Clock deprecation)
    let lastTimeMs = performance.now();
    let elapsed = 0;
    const projVec = new THREE.Vector3();
    let frameId = 0;
    let badgeTick = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const nowMs = performance.now();
      const dt = Math.min((nowMs - lastTimeMs) / 1000, 0.05);
      lastTimeMs = nowMs;
      elapsed += dt;

      // Animate 5-zone fiber-optic data streams, courier drones, Strategy podium & QA badges
      office.updateDynamicEffects(
        elapsed,
        oodaStageRef.current,
        reworkCountRef.current,
        reducedMotion
      );

      // Smooth damped camera glide when switching room / focusing character
      if (camGoalRef.current.active) {
        const lerpAlpha = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(camGoalRef.current.pos, lerpAlpha);
        controls.target.lerp(camGoalRef.current.target, lerpAlpha);
        if (
          camera.position.distanceTo(camGoalRef.current.pos) < 0.05 &&
          controls.target.distanceTo(camGoalRef.current.target) < 0.05
        ) {
          camGoalRef.current.active = false;
        }
      }

      controls.update();

      let orbActive = false;

      // Advance autonomous NPC brain when autopilot is active and avatars are ready
      const npcBrain = npcBrainRef.current;
      if (
        npcBrain &&
        autopilotActiveRef.current &&
        loadedCountRef.current >= HERO_AGENTS.length
      ) {
        const livePositions: Record<
          string,
          { x: number; z: number; isWalking: boolean }
        > = {};
        Object.values(runtimeMap).forEach((rt) => {
          livePositions[rt.config.id] = {
            x: rt.container.position.x,
            z: rt.container.position.z,
            isWalking: rt.walkQueue.length > 0,
          };
        });

        const stepResult = npcBrain.step(dt, livePositions);
        if (stepResult.walkOrders.length > 0 || stepResult.logEvent) {
          const nextStates: Record<string, AgentAnimState> = {};
          const nextLabels: Record<string, string> = {};

          stepResult.walkOrders.forEach((order) => {
            const rt = runtimeMap[order.agentId];
            if (!rt) return;
            rt.walkQueue = order.waypoints.map(
              ([x, y, z]) => new THREE.Vector3(x, y, z)
            );
            rt.walkEndFacingY = order.endFacingY;
            rt.carryingOrb = order.carryOrb;
            rt.walkSeq = -1;
            rt.walkMode = 'npc';
            rt.localNpcState = null;
            const dest = order.waypoints[order.waypoints.length - 1];
            rt.npcAnchorPos = new THREE.Vector3(dest[0], dest[1], dest[2]);
            rt.npcAnchorYaw = order.endFacingY;
            rt.activityLabel = order.activityLabel;

            nextStates[order.agentId] = 'WALKING_HANDOFF';
            nextLabels[order.agentId] = order.activityLabel;
          });

          onNpcActivityUpdateRef.current?.({
            states: Object.keys(nextStates).length > 0 ? nextStates : undefined,
            labels: Object.keys(nextLabels).length > 0 ? nextLabels : undefined,
            log: stepResult.logEvent,
          });
        }
      }

      // Update each Hero Agent's pathfinding, peer avoidance, orientation, pose, and selection ring
      Object.values(runtimeMap).forEach((rt) => {
        const effectiveState =
          rt.walkQueue.length > 0
            ? 'WALKING_HANDOFF'
            : (rt.localNpcState ?? agentStatesRef.current[rt.config.id] ?? 'IDLE');
        const isSel = rt.config.id === selectedAgentRef.current;

        const ringMat = rt.selectRing.material as THREE.MeshBasicMaterial;
        ringMat.opacity = isSel
          ? 0.72 + Math.sin(elapsed * 4.2) * 0.16
          : effectiveState === 'WAITING_APPROVAL'
            ? 0.55 + Math.sin(elapsed * 5.0) * 0.25
            : 0.16;

        if (rt.walkQueue.length > 0) {
          const nextPt = rt.walkQueue[0];
          const toNext = nextPt.clone().sub(rt.container.position);
          toNext.y = 0;
          const dist = toNext.length();
          const speed = 1.78;

          if (dist < 0.09) {
            rt.container.position.x = nextPt.x;
            rt.container.position.z = nextPt.z;
            rt.walkQueue.shift();
            if (rt.walkQueue.length === 0) {
              rt.targetPos.copy(rt.container.position);
              rt.targetYaw = rt.walkEndFacingY;
              rt.carryingOrb = false;

              if (rt.walkMode === 'npc' && npcBrain) {
                rt.walkMode = 'ooda';
                const arrived = npcBrain.notifyWalkCompleted(rt.config.id);
                if (arrived) {
                  rt.localNpcState = arrived.state;
                  rt.activityLabel = arrived.activityLabel;
                  rt.npcAnchorPos = new THREE.Vector3(...arrived.anchorPos);
                  rt.npcAnchorYaw = arrived.anchorYaw;
                  onNpcActivityUpdateRef.current?.({
                    states: { [rt.config.id]: arrived.state },
                    labels: { [rt.config.id]: arrived.activityLabel },
                  });
                }
              } else {
                const finishedSeq = rt.walkSeq;
                rt.walkSeq = -1;
                if (finishedSeq >= 0) {
                  onWalkCompleteRef.current?.(rt.config.id, finishedSeq);
                }
              }
            }
          } else {
            toNext.normalize();
            const stepMove = toNext.clone().multiplyScalar(Math.min(dist, speed * dt));

            // Personal-space steering so walking NPCs smoothly step around peers
            Object.values(runtimeMap).forEach((other) => {
              if (other.config.id === rt.config.id) return;
              const awayX = rt.container.position.x - other.container.position.x;
              const awayZ = rt.container.position.z - other.container.position.z;
              const sepSq = awayX * awayX + awayZ * awayZ;
              if (sepSq > 0.0004 && sepSq < 0.81) {
                const sep = Math.sqrt(sepSq);
                const push = ((0.9 - sep) / 0.9) * 0.75 * dt;
                stepMove.x += (awayX / sep) * push;
                stepMove.z += (awayZ / sep) * push;
              }
            });

            rt.container.position.add(stepMove);
            const desiredYaw = Math.atan2(toNext.x, toNext.z);
            const deltaYaw = Math.atan2(
              Math.sin(desiredYaw - rt.container.rotation.y),
              Math.cos(desiredYaw - rt.container.rotation.y)
            );
            rt.container.rotation.y += deltaYaw * Math.min(1, 9.0 * dt);
          }

          if (rt.carryingOrb) {
            orbActive = true;
            const fwdX = Math.sin(rt.container.rotation.y);
            const fwdZ = Math.cos(rt.container.rotation.y);
            office.handoffOrb.position.set(
              rt.container.position.x + fwdX * 0.45,
              1.18 + Math.sin(elapsed * 6.0) * 0.04,
              rt.container.position.z + fwdZ * 0.45
            );
            office.handoffOrb.rotation.y = elapsed * 2.5;
          }
        } else {
          // Hold autonomous NPC destination when autopilot owns this agent; otherwise align to home desk/stand spot
          const useNpcAnchor = autopilotActiveRef.current && rt.npcAnchorPos !== null;
          if (useNpcAnchor && rt.npcAnchorPos) {
            rt.targetPos.copy(rt.npcAnchorPos);
            rt.targetYaw = rt.npcAnchorYaw ?? rt.config.standFacingY;

            // Subtle peer look awareness when standing near another agent (non-seated)
            if (effectiveState !== 'WORKING') {
              for (const other of Object.values(runtimeMap)) {
                if (other.config.id === rt.config.id) continue;
                const dx = other.container.position.x - rt.container.position.x;
                const dz = other.container.position.z - rt.container.position.z;
                const distSq = dx * dx + dz * dz;
                if (distSq > 0.25 && distSq < 4.2) {
                  const lookYaw = Math.atan2(dx, dz);
                  const baseYaw = rt.npcAnchorYaw ?? 0;
                  const diff = Math.atan2(
                    Math.sin(lookYaw - baseYaw),
                    Math.cos(lookYaw - baseYaw)
                  );
                  if (Math.abs(diff) < 1.25) {
                    rt.targetYaw = baseYaw + diff * 0.45;
                  }
                  break;
                }
              }
            }
          } else {
            const anchor =
              effectiveState === 'WORKING'
                ? rt.config.deskPosition
                : rt.config.standPosition;
            const yaw =
              effectiveState === 'WORKING'
                ? rt.config.deskFacingY
                : rt.config.standFacingY;

            rt.targetPos.set(...anchor);
            rt.targetYaw = yaw;
          }

          rt.container.position.lerp(rt.targetPos, 1 - Math.exp(-5.0 * dt));
          const deltaYaw = Math.atan2(
            Math.sin(rt.targetYaw - rt.container.rotation.y),
            Math.cos(rt.targetYaw - rt.container.rotation.y)
          );
          rt.container.rotation.y += deltaYaw * Math.min(1, 6.5 * dt);
        }

        if (rt.animator) {
          rt.animator.setState(effectiveState);
          rt.animator.setSelected(isSel);
          rt.animator.update(dt, reducedMotion);
        }
      });

      office.handoffOrb.visible = orbActive;
      renderer.render(scene, camera);

      // Update projected 2D HUD nameplates at ~20Hz to keep React ultra-light
      badgeTick += dt;
      if (badgeTick >= 0.05) {
        badgeTick = 0;
        const cw = renderer.domElement.clientWidth;
        const ch = renderer.domElement.clientHeight;
        const nextBadges: ScreenBadge[] = HERO_AGENTS.map((cfg) => {
          const rt = runtimeMap[cfg.id];
          const state =
            rt.walkQueue.length > 0
              ? 'WALKING_HANDOFF'
              : (rt.localNpcState ?? agentStatesRef.current[cfg.id] ?? 'IDLE');
          const headHeight = state === 'WORKING' ? 1.48 : 1.88;
          projVec.set(
            rt.container.position.x,
            rt.container.position.y + headHeight,
            rt.container.position.z
          );
          projVec.project(camera);
          const visible = projVec.z >= -1 && projVec.z <= 1;
          return {
            id: cfg.id,
            name: customDisplayNamesRef.current[cfg.id] ?? cfg.name,
            roleId: cfg.roleId,
            state,
            activityLabel: autopilotActiveRef.current ? rt.activityLabel : '',
            accentHex: cfg.accentHex,
            x: (projVec.x * 0.5 + 0.5) * cw,
            y: (-projVec.y * 0.5 + 0.5) * ch,
            visible,
          };
        });
        setBadges(nextBadges);
      }
    };

    animate();

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', stopCameraGlide);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();

      Object.values(runtimeMap).forEach((rt) => {
        if (rt.avatar) {
          rt.container.remove(rt.avatar.root);
          disposeAvatarAsset(rt.avatar);
        }
        rt.selectRing.geometry.dispose();
        (rt.selectRing.material as THREE.Material).dispose();
        scene.remove(rt.container);
      });

      office.dispose();
      renderer.dispose();
      agentsRef.current = {};
      sceneRef.current = null;
      officeRef.current = null;
    };
  }, []);

  // 2. Sync Cyber Command / Day Studio / Night Ops lighting preset
  useEffect(() => {
    if (officeRef.current && sceneRef.current) {
      officeRef.current.setLighting(lightingPreset, sceneRef.current);
    }
  }, [lightingPreset]);

  // 2B. Redraw Live 3D Holographic Kanban Wall whenever tasks/stage change
  useEffect(() => {
    if (officeRef.current) {
      officeRef.current.updateKanbanWall(kanbanSnapshot);
    }
  }, [kanbanSnapshot]);

  // 2C. Toggle Room Builder 0.5m Grid Overlay & Sync Custom Placed 3D Props
  useEffect(() => {
    if (officeRef.current) {
      officeRef.current.setBuildModeOverlay(buildMode);
    }
  }, [buildMode]);

  useEffect(() => {
    if (officeRef.current) {
      officeRef.current.syncCustomProps(placedProps, selectedPropId);
    }
    npcBrainRef.current?.setCustomProps(placedProps);
  }, [placedProps, selectedPropId]);

  // 2D. Yield autonomous NPC paths immediately when user starts OODA, Builder, or disables Auto NPC
  useEffect(() => {
    if (!autopilotActive) {
      Object.values(agentsRef.current).forEach((rt) => {
        rt.localNpcState = null;
        rt.npcAnchorPos = null;
        rt.npcAnchorYaw = null;
        if (rt.walkMode === 'npc') {
          rt.walkQueue = [];
          rt.carryingOrb = false;
          rt.walkMode = 'ooda';
        }
      });
    }
  }, [autopilotActive]);

  // 2E. Lock one agent temporarily when user manually chooses a pose in Studio Mode
  useEffect(() => {
    if (!manualPoseNotice || manualPoseNotice.seq === 0) return;
    npcBrainRef.current?.lockAgentTemporarily(
      manualPoseNotice.agentId,
      manualPoseNotice.state,
      'Mode Manual',
      25
    );
    const rt = agentsRef.current[manualPoseNotice.agentId];
    if (rt) {
      rt.localNpcState = null;
      rt.npcAnchorPos = null;
      rt.npcAnchorYaw = null;
      if (rt.walkMode === 'npc') {
        rt.walkQueue = [];
        rt.carryingOrb = false;
        rt.walkMode = 'ooda';
      }
    }
  }, [manualPoseNotice]);

  // 3. Smooth Camera Focus Transitions (Overview / Zone / Agent)
  useEffect(() => {
    if (cameraFocus.seq === 0) return;

    if (cameraFocus.kind === 'overview') {
      camGoalRef.current = {
        pos: new THREE.Vector3(...OVERVIEW_CAMERA.pos),
        target: new THREE.Vector3(...OVERVIEW_CAMERA.target),
        active: true,
      };
      return;
    }

    if (cameraFocus.kind === 'zone') {
      const zone = ROOM_ZONES[cameraFocus.id as RoomZoneId];
      if (zone) {
        camGoalRef.current = {
          pos: new THREE.Vector3(...zone.cameraPos),
          target: new THREE.Vector3(...zone.cameraTarget),
          active: true,
        };
      }
      return;
    }

    if (cameraFocus.kind === 'agent') {
      const rt = agentsRef.current[cameraFocus.id];
      if (rt) {
        const p = rt.container.position;
        const offsetX = p.x < 0 ? -2.2 : 2.2;
        const offsetZ = p.z < 0 ? 3.2 : 3.2;
        camGoalRef.current = {
          pos: new THREE.Vector3(p.x + offsetX, 2.25, p.z + offsetZ),
          target: new THREE.Vector3(p.x, 1.15, p.z),
          active: true,
        };
      }
    }
  }, [cameraFocus]);

  // 4. Trigger Waypoint Walking Handoff (User / OODA Run overrides NPC)
  useEffect(() => {
    if (!activeWalk) return;
    npcBrainRef.current?.lockAgentTemporarily(
      activeWalk.agentId,
      'IDLE',
      'Handoff Manual / OODA',
      16
    );
    const rt = agentsRef.current[activeWalk.agentId];
    if (!rt) return;
    rt.walkQueue = activeWalk.waypoints.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    rt.walkEndFacingY = activeWalk.endFacingY;
    rt.carryingOrb = activeWalk.carryOrb;
    rt.walkSeq = activeWalk.seq;
    rt.walkMode = 'ooda';
    rt.localNpcState = null;
    rt.npcAnchorPos = null;
    rt.npcAnchorYaw = null;
  }, [activeWalk]);

  // 5. Swappable Skin Hot-Reload (Custom .vrm or Style 2 .glb dropped in Asset Forge)
  useEffect(() => {
    Object.entries(customAvatarUrls).forEach(([agentId, spec]) => {
      const rt = agentsRef.current[agentId];
      if (!rt || rt.loadedUrl === spec.url) return;

      (async () => {
        try {
          const nextAvatar = await loadAgentAvatar(spec.url, {
            isBlobUrl: spec.url.startsWith('blob:'),
            hintExt: spec.ext,
          });
          if (rt.avatar) {
            rt.container.remove(rt.avatar.root);
            disposeAvatarAsset(rt.avatar);
          }
          nextAvatar.root.traverse((obj) => {
            obj.userData.agentId = agentId;
          });
          rt.avatar = nextAvatar;
          rt.loadedUrl = spec.url;
          rt.container.add(nextAvatar.root);
          rt.animator = new HumanoidAgentAnimator(
            nextAvatar,
            agentStatesRef.current[agentId] ?? rt.config.initialState,
            0.5,
            idleVrmaRef.current
          );
          rt.animator.setSelected(agentId === selectedAgentRef.current);
          setLoadError(null);
        } catch (err) {
          setLoadError(
            `Gagal memuat avatar kustom untuk ${rt.config.name}: ${
              err instanceof Error ? err.message : String(err)
            }`
          );
        }
      })();
    });
  }, [customAvatarUrls]);

  // 6. Attach Custom .vrma Motion Clip across all loaded VRM agents
  useEffect(() => {
    if (!customVrmaUrl) return;
    (async () => {
      const anim = await loadVrmAnimationAsset(customVrmaUrl);
      if (!anim) return;
      idleVrmaRef.current = anim;
      Object.values(agentsRef.current).forEach((rt) => {
        rt.animator?.attachCustomVrma(anim);
      });
    })();
  }, [customVrmaUrl]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B0F14]">
      <div
        ref={mountRef}
        className={`h-full w-full ${
          buildMode
            ? 'cursor-crosshair'
            : 'cursor-grab active:cursor-grabbing'
        }`}
        aria-label="Interactive 3D Agentic Virtual Office"
      />

      {/* Projected 2D Character Nameplates (pointer-events-none container) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {badges.map((b) => {
          if (!b.visible) return null;
          const isSelected = b.id === selectedAgentId;
          return (
            <div
              key={b.id}
              style={{
                transform: `translate3d(${Math.round(b.x)}px, ${Math.round(b.y)}px, 0) translate(-50%, -100%)`,
              }}
              className={`absolute left-0 top-0 select-none rounded-md border px-2 py-0.5 transition-opacity duration-150 ${
                isSelected
                  ? 'border-[#38BDF8] bg-[#121720]/95 text-[#ECF1F7]'
                  : 'border-[#253041] bg-[#121720]/85 text-[#CBD5E1]'
              }`}
            >
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: b.accentHex }}
                />
                <span className="text-[11px] font-semibold leading-none">
                  {b.name}
                </span>
                <span className="font-mono text-[9px] uppercase text-[#9AA8BC]">
                  {b.state.replace('_', ' ')}
                </span>
                {b.activityLabel && (
                  <span className="hidden max-w-[128px] truncate border-l border-[#253041] pl-1.5 text-[10px] text-[#38BDF8] sm:inline">
                    {b.activityLabel}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Loading Progress Pill while 4 smooth VRM models stream in */}
      {loadedCount < HERO_AGENTS.length && (
        <div className="pointer-events-none absolute left-4 top-4 rounded-md border border-[#253041] bg-[#121720]/95 px-3 py-2 text-xs text-[#ECF1F7]">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#38BDF8]" />
            <span>
              Memuat avatar manusia VRM halus ({loadedCount}/{HERO_AGENTS.length})...
            </span>
          </div>
        </div>
      )}

      {loadError && (
        <div className="absolute left-4 top-16 max-w-md rounded-md border border-[#F43F5E]/60 bg-[#181219]/95 px-3 py-2 text-xs text-[#FECDD3]">
          {loadError}
        </div>
      )}
    </div>
  );
}
