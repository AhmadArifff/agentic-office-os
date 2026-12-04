import * as THREE from 'three';
import { ROOM_ZONES, RoomZoneId } from '@/data/roster';

export type LightingPreset = 'studio_day' | 'night_ops';

export interface BuiltOfficeEnvironment {
  group: THREE.Group;
  ambientLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  corePillarRing: THREE.Mesh;
  handoffOrb: THREE.Mesh;
  zoneFloorRings: Record<RoomZoneId, THREE.Mesh>;
  setLighting: (preset: LightingPreset, scene: THREE.Scene) => void;
  dispose: () => void;
}

function createMonitorTexture(title: string, accentHex: string, lines: string[]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0D131D';
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = '#151E2C';
    ctx.fillRect(0, 0, 512, 34);

    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 32, 512, 2);

    ctx.fillStyle = '#E8EEF5';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(title, 16, 22);

    ctx.font = '14px monospace';
    lines.forEach((line, idx) => {
      ctx.fillStyle = idx === 0 ? accentHex : '#9AA8BC';
      ctx.fillText(line, 18, 66 + idx * 28);
    });

    // Subtle status bar chart at bottom right
    for (let i = 0; i < 6; i++) {
      const h = 18 + ((i * 19 + title.length * 7) % 44);
      ctx.fillStyle = i === 4 ? accentHex : '#25354B';
      ctx.fillRect(340 + i * 24, 232 - h, 14, h);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createZoneSignTexture(label: string, subtitle: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#111824';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#2A374C';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 124);

    ctx.fillStyle = accentHex;
    ctx.fillRect(18, 22, 8, 84);

    ctx.fillStyle = '#ECF1F7';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(label.toUpperCase(), 42, 62);

    ctx.fillStyle = '#9AA8BC';
    ctx.font = '20px monospace';
    ctx.fillText(subtitle, 42, 98);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildWorkstation(
  x: number,
  z: number,
  rotY: number,
  zoneTitle: string,
  accentHex: string,
  screenLines: string[]
): THREE.Group {
  const station = new THREE.Group();
  station.position.set(x, 0, z);
  station.rotation.y = rotY;

  const deskTopMat = new THREE.MeshStandardMaterial({
    color: '#202938',
    roughness: 0.42,
    metalness: 0.18,
  });
  const warmWoodAccent = new THREE.MeshStandardMaterial({
    color: '#8C6A4A',
    roughness: 0.65,
    metalness: 0.05,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#121822',
    roughness: 0.35,
    metalness: 0.72,
  });
  const chairFabricMat = new THREE.MeshStandardMaterial({
    color: '#1A2230',
    roughness: 0.85,
    metalness: 0.08,
  });

  // Desk top positioned in front of seated character (+Z local direction from chair)
  const deskGroup = new THREE.Group();
  deskGroup.position.set(0, 0, 0.78);

  const top = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.06, 0.86), deskTopMat);
  top.position.set(0, 0.74, 0);
  top.castShadow = true;
  top.receiveShadow = true;
  deskGroup.add(top);

  // Architectural oak edge inlay along front lip
  const frontLip = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.062, 0.06),
    warmWoodAccent
  );
  frontLip.position.set(0, 0.74, -0.42);
  deskGroup.add(frontLip);

  // Brushed aluminum legs
  for (const lx of [-0.94, 0.94]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.72), frameMat);
    leg.position.set(lx, 0.36, 0);
    leg.castShadow = true;
    deskGroup.add(leg);
  }

  // Dual slim architectural monitors
  const screenTex = createMonitorTexture(zoneTitle, accentHex, screenLines);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: new THREE.Color('#FFFFFF'),
    emissiveMap: screenTex,
    emissiveIntensity: 0.42,
    roughness: 0.2,
    metalness: 0.1,
  });

  for (const [mx, angleY] of [
    [-0.44, 0.16],
    [0.44, -0.16],
  ]) {
    const mon = new THREE.Group();
    mon.position.set(mx, 1.07, 0.18);
    mon.rotation.y = Math.PI + angleY;

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.03), frameMat);
    bezel.castShadow = true;
    mon.add(bezel);

    const display = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.38), screenMat);
    display.position.z = 0.017;
    mon.add(display);

    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.24, 12), frameMat);
    stand.position.set(0, -0.24, -0.02);
    mon.add(stand);

    deskGroup.add(mon);
  }

  // Compact mechanical keyboard + mouse pad
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.02, 0.16), frameMat);
  kb.position.set(0, 0.78, -0.18);
  deskGroup.add(kb);

  // Subtle architectural zone strip on desk rear
  const stripMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.018, 0.02), stripMat);
  strip.position.set(0, 0.75, 0.43);
  deskGroup.add(strip);

  station.add(deskGroup);

  // Ergonomic task chair centered at character desk seat (0, 0, 0)
  const chair = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.5), chairFabricMat);
  seat.position.set(0, 0.44, -0.04);
  seat.castShadow = true;
  chair.add(seat);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.06), chairFabricMat);
  backrest.position.set(0, 0.76, -0.28);
  backrest.rotation.x = -0.1;
  backrest.castShadow = true;
  chair.add(backrest);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.38, 12), frameMat);
  stem.position.set(0, 0.22, -0.04);
  chair.add(stem);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.04, 16), frameMat);
  base.position.set(0, 0.03, -0.04);
  chair.add(base);

  station.add(chair);
  return station;
}

export function buildFuturisticOffice(scene: THREE.Scene): BuiltOfficeEnvironment {
  const group = new THREE.Group();
  group.name = 'AgenticFuturisticOffice';

  // 1. Studio Lighting Rig
  const ambientLight = new THREE.HemisphereLight('#E2EEFF', '#1E293B', 1.15);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight('#FFF8EE', 2.0);
  keyLight.position.set(8, 15, 10);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 42;
  const d = 12.5;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0004;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#8CC8FF', 0.65);
  fillLight.position.set(-10, 8, -8);
  scene.add(fillLight);

  // 2. Architectural Floor Slab & Corridor Channels (Day/Night adaptive materials)
  const floorMat = new THREE.MeshStandardMaterial({
    color: '#2B3545',
    roughness: 0.72,
    metalness: 0.1,
  });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.24, 13.6), floorMat);
  floor.position.set(0, -0.12, 0);
  floor.receiveShadow = true;
  group.add(floor);

  const trimMat = new THREE.MeshStandardMaterial({
    color: '#253143',
    roughness: 0.5,
    metalness: 0.45,
  });

  // Recessed central cross corridor paths (walking lanes between all 4 zones)
  const corridorMat = new THREE.MeshStandardMaterial({
    color: '#1F2938',
    roughness: 0.65,
    metalness: 0.15,
  });
  const corridorX = new THREE.Mesh(new THREE.PlaneGeometry(16.2, 2.2), corridorMat);
  corridorX.rotation.x = -Math.PI / 2;
  corridorX.position.set(0, 0.004, 0.1);
  corridorX.receiveShadow = true;
  group.add(corridorX);

  const corridorZ = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 12.4), corridorMat);
  corridorZ.rotation.x = -Math.PI / 2;
  corridorZ.position.set(0, 0.004, 0.1);
  corridorZ.receiveShadow = true;
  group.add(corridorZ);

  // 3. Four Architectural Room Zones with Floor Pads, Glass Partitions & Signage
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#93C5FD',
    transparent: true,
    opacity: 0.14,
    roughness: 0.1,
    metalness: 0.05,
    transmission: 0.15,
  });

  const zoneFloorRings = {} as Record<RoomZoneId, THREE.Mesh>;

  (Object.keys(ROOM_ZONES) as RoomZoneId[]).forEach((zoneId) => {
    const spec = ROOM_ZONES[zoneId];
    const [cx, , cz] = spec.center;

    // Subtle zone carpet mat
    const rugMat = new THREE.MeshStandardMaterial({
      color: '#1C2533',
      roughness: 0.9,
      metalness: 0.02,
    });
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4.8), rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(cx, 0.006, cz);
    rug.receiveShadow = true;
    group.add(rug);

    // Subtle zone border indicator
    const ringGeo = new THREE.RingGeometry(2.45, 2.52, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: spec.accentHex,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cx, 0.012, cz);
    group.add(ring);
    zoneFloorRings[zoneId] = ring;

    // Architectural signage plaque mounted on back wall of each zone
    const signTex = createZoneSignTexture(spec.label, spec.tierLabel, spec.accentHex);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.35,
      metalness: 0.2,
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), signMat);
    const isBackRow = cz < 0;
    sign.position.set(cx, 2.55, isBackRow ? -6.48 : 6.48);
    sign.rotation.y = isBackRow ? 0 : Math.PI;
    group.add(sign);
  });

  // Back & side architectural low-profile walls + frosted glass wing dividers
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#232D3D',
    roughness: 0.68,
    metalness: 0.14,
  });

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(17.6, 3.2, 0.22), wallMat);
  backWall.position.set(0, 1.6, -6.68);
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.2, 13.6), wallMat);
  leftWall.position.set(-8.68, 1.6, 0);
  leftWall.receiveShadow = true;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.2, 13.6), wallMat);
  rightWall.position.set(8.68, 1.6, 0);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Glass partitions separating front/back wings while leaving wide central atrium open
  for (const gx of [-5.2, 5.2]) {
    const glassPane = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.35, 0.06), glassMat);
    glassPane.position.set(gx, 1.2, 0.1);
    group.add(glassPane);

    const mullionTop = new THREE.Mesh(new THREE.BoxGeometry(5.68, 0.08, 0.1), trimMat);
    mullionTop.position.set(gx, 2.4, 0.1);
    group.add(mullionTop);
  }

  // 4. Four Hero Agent Workstations
  group.add(
    buildWorkstation(-4.6, -3.2, 0, 'COMMAND LOBBY // ARIA', '#38BDF8', [
      '> triage-router: ACTIVE',
      '  OODA Loop: Observe -> Act',
      '  Active Squad: 4 Hero Agents',
      '  Roster Capacity: 24 Roles',
    ])
  );
  group.add(
    buildWorkstation(-4.6, 3.45, Math.PI, 'BUILD LAB // RAKA', '#F59E0B', [
      '> supabase_audit.py: 0 TRAPS',
      '  Private Bucket RLS: LOCKED',
      '  Keyset SQL Index: READY',
      '  No Self-Review: ENFORCED',
    ])
  );
  group.add(
    buildWorkstation(4.6, 3.45, Math.PI, 'QA VAULT // BIMA', '#10B981', [
      '> playwright E2E: PASS',
      '  Boundary & Concurrency: OK',
      '  WCAG AA Contrast: >= 4.5:1',
      '  Independent Review: SIGNED',
    ])
  );
  group.add(
    buildWorkstation(4.6, -3.2, 0, 'BOARDROOM // ARGA', '#F43F5E', [
      '> tech-critic: PRE-MORTEM',
      '  Circuit Breaker: 0 / 3',
      '  Delivery Gate: 4/4 BLOCKS',
      '  Founder Approval: STANDBY',
    ])
  );

  // 5. Central Atrium OODA Hub Pedestal
  const hubBase = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.05, 0.24, 32), trimMat);
  hubBase.position.set(0, 0.12, 0.1);
  hubBase.castShadow = true;
  hubBase.receiveShadow = true;
  group.add(hubBase);

  const corePillarRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.025, 16, 48),
    new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  corePillarRing.rotation.x = Math.PI / 2;
  corePillarRing.position.set(0, 0.3, 0.1);
  group.add(corePillarRing);

  // Architectural server cabinet in Build Lab corner
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.2, 0.8), trimMat);
  rack.position.set(-7.8, 1.1, 5.2);
  rack.castShadow = true;
  group.add(rack);

  const ledMat = new THREE.MeshBasicMaterial({ color: '#10B981' });
  for (let i = 0; i < 6; i++) {
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.02), ledMat);
    led.position.set(-7.36, 0.55 + i * 0.28, 5.05);
    group.add(led);
  }

  // Architectural potted foliage accents (adds warm studio liveliness)
  const potMat = new THREE.MeshStandardMaterial({ color: '#2B3544', roughness: 0.8 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#2D6A4F', roughness: 0.72 });
  for (const [px, pz] of [
    [-7.8, -5.7],
    [7.8, -5.7],
    [7.8, 5.6],
  ]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.45, 14), potMat);
    pot.position.set(px, 0.225, pz);
    pot.castShadow = true;
    group.add(pot);

    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), leafMat);
    canopy.position.set(px, 0.85, pz);
    canopy.scale.set(1, 1.25, 1);
    canopy.castShadow = true;
    group.add(canopy);
  }

  // Holographic Artifact Handoff Orb (carried when agent walks a deliverable to reviewer)
  const handoffOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 1),
    new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 1.2,
      roughness: 0.15,
      metalness: 0.3,
    })
  );
  handoffOrb.visible = false;
  group.add(handoffOrb);

  scene.add(group);

  const setLighting = (preset: LightingPreset, targetScene: THREE.Scene) => {
    if (preset === 'studio_day') {
      targetScene.background = new THREE.Color('#1B2433');
      targetScene.fog = new THREE.Fog('#1B2433', 26, 52);
      floorMat.color.set('#313D50');
      corridorMat.color.set('#3B495E');
      wallMat.color.set('#263244');
      ambientLight.color.set('#F4F8FF');
      ambientLight.groundColor.set('#3B4A62');
      ambientLight.intensity = 1.85;
      keyLight.color.set('#FFF9F0');
      keyLight.intensity = 2.45;
      fillLight.color.set('#BAE6FD');
      fillLight.intensity = 1.05;
    } else {
      targetScene.background = new THREE.Color('#090D13');
      targetScene.fog = new THREE.Fog('#090D13', 20, 44);
      floorMat.color.set('#18202C');
      corridorMat.color.set('#202A3A');
      wallMat.color.set('#141B26');
      ambientLight.color.set('#A5C4EB');
      ambientLight.groundColor.set('#131C2B');
      ambientLight.intensity = 1.0;
      keyLight.color.set('#DCEBFF');
      keyLight.intensity = 1.55;
      fillLight.color.set('#38BDF8');
      fillLight.intensity = 0.7;
    }
  };

  setLighting('studio_day', scene);

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          for (const val of Object.values(m)) {
            if (val instanceof THREE.Texture) val.dispose();
          }
          m.dispose();
        }
      }
    });
    scene.remove(group);
    scene.remove(ambientLight);
    scene.remove(keyLight);
    scene.remove(fillLight);
  };

  return {
    group,
    ambientLight,
    keyLight,
    fillLight,
    corePillarRing,
    handoffOrb,
    zoneFloorRings,
    setLighting,
    dispose,
  };
}
