import * as THREE from 'three';
import { ROOM_ZONES, RoomZoneId } from '@/data/roster';
import type { PlacedOfficeProp } from '@/data/office-props';

export type LightingPreset = 'cyber_command' | 'studio_day' | 'night_ops';

export interface KanbanWallSnapshot {
  oodaStage: string;
  reworkCount: number;
  backlogTitles: string[];
  inProgressTitles: string[];
  qaTestingTitles: string[];
  finishedTitles: string[];
}

export interface BuiltOfficeEnvironment {
  group: THREE.Group;
  customPropsGroup: THREE.Group;
  buildGhostRing: THREE.Mesh;
  ambientLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  corePillarRing: THREE.Mesh;
  handoffOrb: THREE.Mesh;
  zoneFloorRings: Record<RoomZoneId, THREE.Mesh>;
  setLighting: (preset: LightingPreset, scene: THREE.Scene) => void;
  updateKanbanWall: (snapshot: KanbanWallSnapshot) => void;
  setBuildModeOverlay: (visible: boolean) => void;
  syncCustomProps: (
    props: PlacedOfficeProp[],
    selectedPropId: string | null
  ) => void;
  updateDynamicEffects: (
    elapsed: number,
    activeStage: string,
    reworkCount: number,
    reducedMotion: boolean
  ) => void;
  dispose: () => void;
}

function createFloorGridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#101826';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#1B293F';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    ctx.fillStyle = '#263B59';
    for (let x = 0; x <= 512; x += 64) {
      for (let y = 0; y <= 512; y += 64) {
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkylineBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, '#070D19');
    grad.addColorStop(0.6, '#0C172A');
    grad.addColorStop(1, '#12243F');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 384);

    // Subtle futuristic skyline silhouettes + sparse lit windows
    const buildings = [
      [18, 120, 68],
      [96, 80, 56],
      [164, 148, 82],
      [258, 62, 74],
      [346, 134, 62],
      [422, 92, 88],
      [524, 152, 66],
      [602, 70, 84],
      [698, 122, 76],
      [788, 88, 92],
      [892, 138, 72],
      [974, 102, 48],
    ];

    buildings.forEach(([bx, topY, bw], idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#0B1322' : '#0E1A2E';
      ctx.fillRect(bx, topY, bw, 384 - topY);
      ctx.strokeStyle = '#1E3352';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, topY, bw, 384 - topY);

      for (let wy = topY + 14; wy < 368; wy += 16) {
        for (let wx = bx + 8; wx < bx + bw - 10; wx += 14) {
          if ((wx * 7 + wy * 13 + idx * 19) % 5 === 0) {
            ctx.fillStyle = (wx + wy) % 3 === 0 ? '#38BDF8' : '#60A5FA';
            ctx.globalAlpha = 0.45;
            ctx.fillRect(wx, wy, 6, 4);
            ctx.globalAlpha = 1;
          }
        }
      }
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMonitorTexture(
  title: string,
  accentHex: string,
  lines: string[]
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0A101B';
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = '#141E2F';
    ctx.fillRect(0, 0, 512, 34);

    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 32, 512, 3);

    ctx.fillStyle = '#ECF1F7';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(title, 16, 22);

    ctx.font = '14px monospace';
    lines.forEach((line, idx) => {
      ctx.fillStyle = idx === 0 ? accentHex : '#9AA8BC';
      ctx.fillText(line, 18, 66 + idx * 28);
    });

    for (let i = 0; i < 6; i++) {
      const h = 20 + ((i * 19 + title.length * 7) % 44);
      ctx.fillStyle = i === 4 ? accentHex : '#22334D';
      ctx.fillRect(344 + i * 24, 232 - h, 14, h);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHoloCodeWallTexture(
  title: string,
  accentHex: string,
  codeLines: string[]
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(10, 18, 32, 0.88)';
    ctx.fillRect(0, 0, 768, 384);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 760, 376);

    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.fillRect(6, 6, 756, 44);

    ctx.fillStyle = '#ECF1F7';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(title, 22, 35);

    ctx.font = '16px monospace';
    codeLines.forEach((line, idx) => {
      ctx.fillStyle = idx % 3 === 0 ? accentHex : '#CBD5E1';
      ctx.fillText(line, 24, 84 + idx * 32);
    });

    // Subtle telemetry graph on right third
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const pts = [280, 240, 260, 195, 215, 165, 185, 140];
    pts.forEach((py, i) => {
      const px = 500 + i * 34;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createZoneFloorLabelTexture(
  label: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0D1524';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 90);

    ctx.fillStyle = accentHex;
    ctx.fillRect(14, 16, 10, 64);

    ctx.fillStyle = '#ECF1F7';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(label.toUpperCase(), 38, 60);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStatusHoloBadgeTexture(
  text: string,
  accentHex: string,
  bgHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 80);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 74);

    ctx.fillStyle = '#ECF1F7';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(text, 128, 52);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDroneFaceTexture(accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0B1320';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 116, 116);

    // Friendly geometric visor eyes + smile
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(42, 52, 10, 0, Math.PI * 2);
    ctx.arc(86, 52, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(64, 72, 18, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawKanbanWallCanvas(
  canvas: HTMLCanvasElement,
  snapshot: KanbanWallSnapshot
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = '#0A1220';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // Header strip
  ctx.fillStyle = '#111D31';
  ctx.fillRect(6, 6, W - 12, 54);
  ctx.fillStyle = '#ECF1F7';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('LIVE 3D KANBAN BOARD // OODA TASK FLOW', 24, 41);

  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(
    `STAGE: ${snapshot.oodaStage.toUpperCase()} | REWORK ${snapshot.reworkCount}/3`,
    W - 24,
    40
  );
  ctx.textAlign = 'left';

  const columns: Array<{
    title: string;
    accent: string;
    items: string[];
  }> = [
    {
      title: 'BACKLOG',
      accent: '#38BDF8',
      items: snapshot.backlogTitles,
    },
    {
      title: 'IN PROGRESS',
      accent: '#F59E0B',
      items: snapshot.inProgressTitles,
    },
    {
      title: 'QA TESTING',
      accent: '#C084FC',
      items: snapshot.qaTestingTitles,
    },
    {
      title: 'FINISHED',
      accent: '#10B981',
      items: snapshot.finishedTitles,
    },
  ];

  const colW = (W - 60) / 4;
  columns.forEach((col, cIdx) => {
    const x = 18 + cIdx * (colW + 8);
    const y = 74;
    const colH = H - 92;

    ctx.fillStyle = '#101A2C';
    ctx.fillRect(x, y, colW, colH);
    ctx.strokeStyle = `${col.accent}88`;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, colW, colH);

    // Column Header
    ctx.fillStyle = col.accent;
    ctx.fillRect(x, y, colW, 38);
    ctx.fillStyle = '#090F1A';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`${col.title} (${col.items.length})`, x + 12, y + 25);

    // Task Cards
    const cards = col.items.slice(0, 4);
    if (cards.length === 0) {
      ctx.fillStyle = '#53657E';
      ctx.font = '14px monospace';
      ctx.fillText('Menunggu tugas...', x + 14, y + 76);
    } else {
      cards.forEach((title, idx) => {
        const cy = y + 50 + idx * 88;
        ctx.fillStyle = '#17243A';
        ctx.fillRect(x + 10, cy, colW - 20, 76);
        ctx.fillStyle = col.accent;
        ctx.fillRect(x + 10, cy, 5, 76);

        ctx.fillStyle = '#ECF1F7';
        ctx.font = 'bold 14px sans-serif';
        const line1 = title.slice(0, 24);
        const line2 = title.length > 24 ? `${title.slice(24, 46)}...` : '';
        ctx.fillText(line1, x + 22, cy + 28);
        if (line2) {
          ctx.fillStyle = '#9AA8BC';
          ctx.font = '13px sans-serif';
          ctx.fillText(line2, x + 22, cy + 52);
        }
      });
    }
  });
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
    color: '#192436',
    roughness: 0.38,
    metalness: 0.28,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#101723',
    roughness: 0.35,
    metalness: 0.72,
  });
  const chairFabricMat = new THREE.MeshStandardMaterial({
    color: '#162030',
    roughness: 0.85,
    metalness: 0.08,
  });

  const deskGroup = new THREE.Group();
  deskGroup.position.set(0, 0, 0.78);

  const top = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.06, 0.86), deskTopMat);
  top.position.set(0, 0.74, 0);
  top.castShadow = true;
  top.receiveShadow = true;
  deskGroup.add(top);

  const stripMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  const frontLip = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.025, 0.03),
    stripMat
  );
  frontLip.position.set(0, 0.74, -0.43);
  deskGroup.add(frontLip);

  for (const lx of [-0.94, 0.94]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.72), frameMat);
    leg.position.set(lx, 0.36, 0);
    leg.castShadow = true;
    deskGroup.add(leg);
  }

  const screenTex = createMonitorTexture(zoneTitle, accentHex, screenLines);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: new THREE.Color('#FFFFFF'),
    emissiveMap: screenTex,
    emissiveIntensity: 0.52,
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

    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.035, 0.24, 10),
      frameMat
    );
    stand.position.set(0, -0.24, -0.02);
    mon.add(stand);

    deskGroup.add(mon);
  }

  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.02, 0.16), frameMat);
  kb.position.set(0, 0.78, -0.18);
  deskGroup.add(kb);

  const rearStrip = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.018, 0.02),
    stripMat
  );
  rearStrip.position.set(0, 0.75, 0.43);
  deskGroup.add(rearStrip);

  station.add(deskGroup);

  const chair = new THREE.Group();
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.07, 0.5),
    chairFabricMat
  );
  seat.position.set(0, 0.44, -0.04);
  seat.castShadow = true;
  chair.add(seat);

  const backrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.56, 0.06),
    chairFabricMat
  );
  backrest.position.set(0, 0.76, -0.28);
  backrest.rotation.x = -0.1;
  backrest.castShadow = true;
  chair.add(backrest);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.045, 0.38, 10),
    frameMat
  );
  stem.position.set(0, 0.22, -0.04);
  chair.add(stem);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.3, 0.04, 14),
    frameMat
  );
  base.position.set(0, 0.03, -0.04);
  chair.add(base);

  station.add(chair);
  return station;
}

function buildCourierDrone(accentHex: string): THREE.Group {
  const drone = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#1E2A3C',
    roughness: 0.35,
    metalness: 0.55,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.42), bodyMat);
  body.castShadow = true;
  drone.add(body);

  const faceTex = createDroneFaceTexture(accentHex);
  const faceMat = new THREE.MeshBasicMaterial({ map: faceTex });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.26), faceMat);
  face.position.set(0, 0, 0.215);
  drone.add(face);

  // 4 corner quad-rotor rings
  for (const [rx, rz] of [
    [-0.3, -0.26],
    [0.3, -0.26],
    [-0.3, 0.26],
    [0.3, 0.26],
  ]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.04), bodyMat);
    arm.position.set(rx * 0.65, 0.14, rz * 0.65);
    drone.add(arm);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.015, 8, 18),
      glowMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(rx, 0.17, rz);
    drone.add(ring);
  }

  return drone;
}

interface DataConduitRuntime {
  id: string;
  curve: THREE.CatmullRomCurve3;
  tubeMat: THREE.MeshBasicMaterial;
  pulses: THREE.Mesh[];
  speed: number;
}

function disposeObjectSubtree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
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
}

function buildCustomPropMesh(
  prop: PlacedOfficeProp,
  isSelected: boolean
): THREE.Group {
  const root = new THREE.Group();
  root.position.set(prop.x, 0, prop.z);
  root.rotation.y = prop.rotY;
  root.userData.customPropId = prop.id;

  const darkMetal = new THREE.MeshStandardMaterial({
    color: '#172234',
    roughness: 0.42,
    metalness: 0.55,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: prop.accentHex,
    emissive: prop.accentHex,
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });

  if (prop.type === 'holo_table') {
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.58, 0.78, 20),
      darkMetal
    );
    pedestal.position.y = 0.39;
    pedestal.castShadow = true;
    root.add(pedestal);

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 0.88, 0.08, 28),
      darkMetal
    );
    disc.position.y = 0.82;
    disc.castShadow = true;
    root.add(disc);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.03, 10, 32), glowMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.88;
    root.add(ring);

    const holoCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({
        color: prop.accentHex,
        wireframe: true,
        transparent: true,
        opacity: 0.85,
      })
    );
    holoCore.position.y = 1.28;
    root.add(holoCore);
  } else if (prop.type === 'server_rack') {
    const cabinet = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 2.05, 0.8),
      darkMetal
    );
    cabinet.position.y = 1.025;
    cabinet.castShadow = true;
    root.add(cabinet);

    for (let i = 0; i < 5; i++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.04), glowMat);
      strip.position.set(0, 0.42 + i * 0.32, 0.41);
      root.add(strip);
    }
  } else if (prop.type === 'kanban_kiosk') {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.5), darkMetal);
    stand.position.y = 0.07;
    root.add(stand);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.55, 0.08), darkMetal);
    frame.position.y = 1.05;
    frame.castShadow = true;
    root.add(frame);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.32, 1.38),
      new THREE.MeshBasicMaterial({
        color: prop.accentHex,
        transparent: true,
        opacity: 0.35,
      })
    );
    screen.position.set(0, 1.05, 0.048);
    root.add(screen);
  } else if (prop.type === 'bio_pod') {
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.28, 0.52, 16),
      darkMetal
    );
    pot.position.y = 0.26;
    pot.castShadow = true;
    root.add(pot);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 8, 24), glowMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.52;
    root.add(rim);

    const foliage = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.46, 1),
      new THREE.MeshStandardMaterial({
        color: '#1F7A5A',
        roughness: 0.72,
      })
    );
    foliage.position.y = 0.96;
    foliage.scale.set(1, 1.25, 1);
    foliage.castShadow = true;
    root.add(foliage);
  } else if (prop.type === 'drone_dock') {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.72, 0.12, 24),
      darkMetal
    );
    pad.position.y = 0.06;
    root.add(pad);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 10, 28), glowMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.14;
    root.add(halo);
  } else {
    // workstation_pod
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.72), darkMetal);
    desk.position.y = 0.74;
    desk.castShadow = true;
    root.add(desk);

    for (const lx of [-0.66, 0.66]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.6), darkMetal);
      leg.position.set(lx, 0.36, 0);
      root.add(leg);
    }

    const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.04), darkMetal);
    monitor.position.set(0, 1.05, -0.18);
    root.add(monitor);

    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.34, 0.02), glowMat);
    glowStrip.position.set(0, 1.05, -0.155);
    root.add(glowStrip);
  }

  if (isSelected) {
    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.8, 32),
      new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      })
    );
    selRing.rotation.x = -Math.PI / 2;
    selRing.position.y = 0.032;
    root.add(selRing);
  }

  root.traverse((child) => {
    child.userData.customPropId = prop.id;
  });

  return root;
}

export function buildFuturisticOffice(scene: THREE.Scene): BuiltOfficeEnvironment {
  const group = new THREE.Group();
  group.name = 'AgenticCyberCommandOffice5Zone';

  // 1. Studio & Cyber Lighting Rig
  const ambientLight = new THREE.HemisphereLight('#C7E2FF', '#121B2B', 1.2);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight('#FFF6EC', 1.9);
  keyLight.position.set(-10, 17, 12);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 48;
  const d = 14.5;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0004;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#38BDF8', 0.85);
  fillLight.position.set(12, 9, -10);
  scene.add(fillLight);

  // 2. Architectural Tech Floor Slab (19.6 x 15.6) + Perimeter Neon Rim
  const floorTex = createFloorGridTexture();
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: '#1C283B',
    roughness: 0.64,
    metalness: 0.22,
  });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.28, 15.6), floorMat);
  floor.position.set(0, -0.14, 0);
  floor.receiveShadow = true;
  group.add(floor);

  const trimMat = new THREE.MeshStandardMaterial({
    color: '#1B273A',
    roughness: 0.45,
    metalness: 0.55,
  });

  // 3. Two Corner Panoramic Glass Walls + Futuristic Skyline Backdrop (Visible in Isometric View)
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#152033',
    roughness: 0.62,
    metalness: 0.25,
  });
  const skylineTex = createSkylineBackdropTexture();
  const skylineMat = new THREE.MeshBasicMaterial({
    map: skylineTex,
    transparent: true,
    opacity: 0.9,
  });

  // Back-Left Wall (z = -7.65)
  const backBaseWall = new THREE.Mesh(
    new THREE.BoxGeometry(19.6, 0.85, 0.24),
    wallMat
  );
  backBaseWall.position.set(0, 0.425, -7.65);
  group.add(backBaseWall);

  const backWindow = new THREE.Mesh(new THREE.PlaneGeometry(19.2, 4.4), skylineMat);
  backWindow.position.set(0, 3.0, -7.52);
  group.add(backWindow);

  // Back-Right Wall (x = +9.65)
  const rightBaseWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.85, 15.6),
    wallMat
  );
  rightBaseWall.position.set(9.65, 0.425, 0);
  group.add(rightBaseWall);

  const rightWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(15.2, 4.4),
    skylineMat
  );
  rightWindow.rotation.y = -Math.PI / 2;
  rightWindow.position.set(9.52, 3.0, 0);
  group.add(rightWindow);

  // Structural corner pillars & glass mullions
  for (const px of [-9.65, -3.2, 3.2, 9.65]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.2, 0.24), trimMat);
    col.position.set(px, 2.6, -7.65);
    group.add(col);
  }
  for (const pz of [-2.4, 2.8, 7.65]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.2, 0.24), trimMat);
    col.position.set(9.65, 2.6, pz);
    group.add(col);
  }

  // 4. Five Color-Coded Departmental Zones with Circuit Perimeter Borders & Floor Labels
  const zoneFloorRings = {} as Record<RoomZoneId, THREE.Mesh>;

  (Object.keys(ROOM_ZONES) as RoomZoneId[]).forEach((zoneId) => {
    const spec = ROOM_ZONES[zoneId];
    const [cx, , cz] = spec.center;
    const [zw, zd] = spec.size;

    const padMat = new THREE.MeshStandardMaterial({
      color: '#111B2B',
      roughness: 0.78,
      metalness: 0.14,
    });
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(zw, zd), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(cx, 0.008, cz);
    pad.receiveShadow = true;
    group.add(pad);

    // 4 crisp neon perimeter strips framing each zone
    const borderMat = new THREE.MeshBasicMaterial({
      color: spec.accentHex,
      transparent: true,
      opacity: 0.78,
    });
    const t = 0.06;
    const h = 0.016;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(zw, h, t), borderMat);
    topBar.position.set(cx, 0.016, cz - zd / 2);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(zw, h, t), borderMat);
    botBar.position.set(cx, 0.016, cz + zd / 2);
    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(t, h, zd), borderMat);
    leftBar.position.set(cx - zw / 2, 0.016, cz);
    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(t, h, zd), borderMat);
    rightBar.position.set(cx + zw / 2, 0.016, cz);
    group.add(topBar, botBar, leftBar, rightBar);
    zoneFloorRings[zoneId] = botBar;

    // Angled floor signage plaque facing Isometric camera
    const labelTex = createZoneFloorLabelTexture(spec.label, spec.accentHex);
    const labelMat = new THREE.MeshBasicMaterial({ map: labelTex });
    const labelMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.5), labelMat);
    const labelOffsetX = zoneId === 'strategy' ? -1.4 : 0;
    labelMesh.position.set(cx + labelOffsetX, 0.28, cz + zd / 2 - 0.14);
    labelMesh.rotation.x = -0.35;
    labelMesh.rotation.y = -0.25;
    group.add(labelMesh);
  });

  // 5. Strategy & Management Holographic Command Podium + Floating Code Wall Screens
  const podiumBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.38, 1.56, 0.16, 40),
    trimMat
  );
  podiumBase.position.set(-5.6, 0.08, -4.0);
  podiumBase.receiveShadow = true;
  group.add(podiumBase);

  const corePillarRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.42, 0.04, 16, 48),
    new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 1.3,
      roughness: 0.2,
    })
  );
  corePillarRing.rotation.x = Math.PI / 2;
  corePillarRing.position.set(-5.6, 0.18, -4.0);
  group.add(corePillarRing);

  const podiumAura = new THREE.Mesh(
    new THREE.CylinderGeometry(1.24, 1.38, 1.65, 32, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.09,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  podiumAura.position.set(-5.6, 0.98, -4.0);
  group.add(podiumAura);

  // Giant translucent Holographic Code & Telemetry Wall Screens behind Strategy zone
  const holoCodeTex1 = createHoloCodeWallTexture(
    'ORCHESTRATOR // OODA ENGINE',
    '#38BDF8',
    [
      'observe(brief) -> classify(builder, reviewer)',
      'assert(builderRole !== reviewerRole) // No Self-Review',
      'vault.decrypt(workspaceId, "gemini", AES_256_GCM)',
      'artifacts.save("private-workspace-artifacts")',
      'if (reworkCount >= 3) tripCircuitBreaker()',
      'await founder.escalationGate(runId)',
    ]
  );
  const holoCodeScreen1 = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 2.7),
    new THREE.MeshBasicMaterial({
      map: holoCodeTex1,
      transparent: true,
      opacity: 0.92,
    })
  );
  holoCodeScreen1.position.set(-5.0, 2.75, -7.12);
  group.add(holoCodeScreen1);

  const holoCodeTex2 = createHoloCodeWallTexture(
    'GOVERNANCE // 24-AGENT TELEMETRY',
    '#60A5FA',
    [
      'active_pool_cap : 8 / 24 (60fps VRM Budget)',
      'db_local        : Prisma SQLite WAL Mode',
      'deploy_target   : Supabase PostgreSQL + RLS',
      'auth_guard      : HttpOnly Session -> getClaims()',
      'stream_channel  : SSE /api/events/stream LIVE',
      'visual_gate     : Cyber Command 5-Zone Active',
    ]
  );
  const holoCodeScreen2 = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 2.45),
    new THREE.MeshBasicMaterial({
      map: holoCodeTex2,
      transparent: true,
      opacity: 0.88,
    })
  );
  holoCodeScreen2.position.set(1.2, 2.75, -7.12);
  group.add(holoCodeScreen2);

  // 6. LIVE 3D HOLOGRAPHIC KANBAN WALL (Back-Right Wall x = +9.12 facing -X)
  const kanbanCanvas = document.createElement('canvas');
  kanbanCanvas.width = 1024;
  kanbanCanvas.height = 512;
  drawKanbanWallCanvas(kanbanCanvas, {
    oodaStage: 'observe',
    reworkCount: 0,
    backlogTitles: ['Siapkan migrasi 24 Roster', 'Audit OWASP BYOK Vault'],
    inProgressTitles: ['Build API & Prisma Schema'],
    qaTestingTitles: ['Playwright & No Self-Review'],
    finishedTitles: ['Fase 1 Visual Gate VRM'],
  });
  const kanbanTex = new THREE.CanvasTexture(kanbanCanvas);
  kanbanTex.colorSpace = THREE.SRGBColorSpace;

  const kanbanWall = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 3.4),
    new THREE.MeshBasicMaterial({
      map: kanbanTex,
      transparent: true,
      opacity: 0.96,
    })
  );
  kanbanWall.rotation.y = -Math.PI / 2;
  kanbanWall.position.set(9.12, 2.65, -0.9);
  group.add(kanbanWall);

  // 7. Workstations Across All 5 Zones + Twin Blinking Server Racks
  group.add(
    buildWorkstation(-0.6, -4.4, 0, 'STRATEGY // ARGA', '#38BDF8', [
      '> tech-critic: PRE-MORTEM',
      '  Circuit Breaker: 0 / 3',
      '  Delivery Gate: 4/4 BLOCKS',
      '  Founder Sign-off: STANDBY',
    ])
  );
  group.add(
    buildWorkstation(-2.8, 1.1, Math.PI, 'CODE & DEV // RAKA', '#60A5FA', [
      '> prisma migrate: WAL OK',
      '  BYOK Vault: AES-256-GCM',
      '  Gemini OODA: READY',
      '  No Self-Review: LOCKED',
    ])
  );
  group.add(
    buildWorkstation(-2.4, 5.2, Math.PI, 'DATA & RESEARCH // LAB', '#10B981', [
      '> graphify: CODEBASE MAP',
      '  SQL Audit: HIGH = 0',
      '  Dataset Integrity: 100%',
      '  ML Vision Pool: STANDBY',
    ])
  );
  group.add(
    buildWorkstation(4.2, 4.4, -Math.PI * 0.5, 'CREATIVE // STUDIO', '#F59E0B', [
      '> design-dna: CYBER HUD',
      '  WCAG AA Contrast: 12/12',
      '  0 Em Dash Filter: PASS',
      '  Asset Forge: READY',
    ])
  );
  group.add(
    buildWorkstation(4.8, -1.6, -Math.PI * 0.5, 'QA VAULT // BIMA', '#C084FC', [
      '> independent QA: ACTIVE',
      '  Builder != Reviewer: OK',
      '  Regression Suite: PASSED',
      '  Storage Isolation: PASS',
    ])
  );

  // Twin Glowing Server Racks in Code & Development
  const serverLeds: THREE.Mesh[] = [];
  for (const rz of [0.2, 2.1]) {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.35, 0.92), trimMat);
    rack.position.set(-7.6, 1.175, rz);
    rack.castShadow = true;
    group.add(rack);

    for (let i = 0; i < 6; i++) {
      const ledMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#38BDF8' : '#10B981',
      });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.48), ledMat);
      led.position.set(-7.12, 0.45 + i * 0.31, rz);
      group.add(led);
      serverLeds.push(led);
    }
  }

  // 8. Floating 3D QA PASSED / FAILED Holographic Badges above Quality Assurance Zone
  const passedBadgeMat = new THREE.MeshBasicMaterial({
    map: createStatusHoloBadgeTexture('PASSED', '#10B981', '#0B1F1A'),
    transparent: true,
    opacity: 0.95,
  });
  const passedBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 0.46),
    passedBadgeMat
  );
  passedBadge.position.set(3.85, 2.25, -2.55);
  passedBadge.rotation.y = -0.45;
  group.add(passedBadge);

  const failedBadgeMat = new THREE.MeshBasicMaterial({
    map: createStatusHoloBadgeTexture('FAILED', '#FB7185', '#241019'),
    transparent: true,
    opacity: 0.32,
  });
  const failedBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 0.46),
    failedBadgeMat
  );
  failedBadge.position.set(5.9, 2.15, -0.45);
  failedBadge.rotation.y = -0.55;
  group.add(failedBadge);

  // 9. Animated Inter-Zone Fiber-Optic Data Streams (5 Conduits + Sliding Data Pulse Orbs)
  const conduitSpecs: Array<{
    id: string;
    color: string;
    points: [number, number, number][];
    speed: number;
  }> = [
    {
      id: 'strategy_to_code',
      color: '#38BDF8',
      points: [
        [-5.2, 0.12, -2.5],
        [-4.2, 0.28, -1.0],
        [-3.0, 0.12, 0.2],
      ],
      speed: 0.26,
    },
    {
      id: 'code_to_data',
      color: '#10B981',
      points: [
        [-2.8, 0.12, 2.6],
        [-2.6, 0.26, 3.6],
        [-2.4, 0.12, 4.4],
      ],
      speed: 0.22,
    },
    {
      id: 'code_to_creative',
      color: '#F59E0B',
      points: [
        [-1.0, 0.12, 2.0],
        [1.1, 0.32, 3.1],
        [3.1, 0.12, 4.0],
      ],
      speed: 0.21,
    },
    {
      id: 'code_to_qa',
      color: '#C084FC',
      points: [
        [-0.8, 0.12, 0.8],
        [1.4, 0.35, -0.2],
        [3.6, 0.12, -1.2],
      ],
      speed: 0.28,
    },
    {
      id: 'qa_to_strategy',
      color: '#10B981',
      points: [
        [3.6, 0.12, -2.8],
        [1.5, 0.32, -3.9],
        [-0.4, 0.12, -4.1],
      ],
      speed: 0.24,
    },
  ];

  const conduits: DataConduitRuntime[] = conduitSpecs.map((spec) => {
    const curve = new THREE.CatmullRomCurve3(
      spec.points.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    );
    const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.032, 8, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: spec.color,
      transparent: true,
      opacity: 0.45,
    });
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    group.add(tube);

    const pulseGeo = new THREE.SphereGeometry(0.085, 10, 10);
    const pulseMat = new THREE.MeshBasicMaterial({ color: spec.color });
    const pulses = [0, 0.5].map(() => {
      const p = new THREE.Mesh(pulseGeo, pulseMat);
      group.add(p);
      return p;
    });

    return {
      id: spec.id,
      curve,
      tubeMat,
      pulses,
      speed: spec.speed,
    };
  });

  // 10. Two Hovering Helper Courier Drones (Front-Left & Front-Right Perimeter)
  const droneLeft = buildCourierDrone('#38BDF8');
  droneLeft.position.set(-7.4, 1.55, 5.4);
  droneLeft.rotation.y = 0.65;
  group.add(droneLeft);

  const droneRight = buildCourierDrone('#F59E0B');
  droneRight.position.set(7.4, 1.55, 5.2);
  droneRight.rotation.y = -0.65;
  group.add(droneRight);

  // Holographic Artifact Handoff Orb (carried when agent walks a deliverable)
  const handoffOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 1),
    new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.3,
    })
  );
  handoffOrb.visible = false;
  group.add(handoffOrb);

  // Interactive Room Builder Layer (Custom Props + Snap Grid Overlay + Ghost Cursor)
  const customPropsGroup = new THREE.Group();
  customPropsGroup.name = 'CustomOfficePropsGroup';
  group.add(customPropsGroup);

  const buildGridHelper = new THREE.GridHelper(18, 36, '#38BDF8', '#1E3352');
  buildGridHelper.position.set(0, 0.024, 0);
  buildGridHelper.visible = false;
  group.add(buildGridHelper);

  const buildGhostRing = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.5, 28),
    new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    })
  );
  buildGhostRing.rotation.x = -Math.PI / 2;
  buildGhostRing.position.set(0, 0.036, 0);
  buildGhostRing.visible = false;
  group.add(buildGhostRing);

  scene.add(group);

  const setLighting = (preset: LightingPreset, targetScene: THREE.Scene) => {
    if (preset === 'cyber_command') {
      targetScene.background = new THREE.Color('#070C16');
      targetScene.fog = new THREE.Fog('#070C16', 28, 60);
      floorMat.color.set('#1F2F47');
      wallMat.color.set('#162338');
      ambientLight.color.set('#A5D1FF');
      ambientLight.groundColor.set('#142034');
      ambientLight.intensity = 1.48;
      keyLight.color.set('#FFF6EC');
      keyLight.intensity = 2.15;
      fillLight.color.set('#38BDF8');
      fillLight.intensity = 1.12;
    } else if (preset === 'studio_day') {
      targetScene.background = new THREE.Color('#1A2332');
      targetScene.fog = new THREE.Fog('#1A2332', 30, 62);
      floorMat.color.set('#303D52');
      wallMat.color.set('#243043');
      ambientLight.color.set('#F4F8FF');
      ambientLight.groundColor.set('#3B4A62');
      ambientLight.intensity = 1.85;
      keyLight.color.set('#FFF9F0');
      keyLight.intensity = 2.45;
      fillLight.color.set('#BAE6FD');
      fillLight.intensity = 1.05;
    } else {
      targetScene.background = new THREE.Color('#090D13');
      targetScene.fog = new THREE.Fog('#090D13', 24, 52);
      floorMat.color.set('#17202D');
      wallMat.color.set('#131B26');
      ambientLight.color.set('#A5C4EB');
      ambientLight.groundColor.set('#131C2B');
      ambientLight.intensity = 1.0;
      keyLight.color.set('#DCEBFF');
      keyLight.intensity = 1.65;
      fillLight.color.set('#38BDF8');
      fillLight.intensity = 0.72;
    }
  };

  setLighting('cyber_command', scene);

  const updateKanbanWall = (snapshot: KanbanWallSnapshot) => {
    drawKanbanWallCanvas(kanbanCanvas, snapshot);
    kanbanTex.needsUpdate = true;
  };

  const setBuildModeOverlay = (visible: boolean) => {
    buildGridHelper.visible = visible;
    if (!visible) {
      buildGhostRing.visible = false;
    }
  };

  const syncCustomProps = (
    props: PlacedOfficeProp[],
    selectedPropId: string | null
  ) => {
    while (customPropsGroup.children.length > 0) {
      const child = customPropsGroup.children[0];
      customPropsGroup.remove(child);
      disposeObjectSubtree(child);
    }
    props.forEach((p) => {
      customPropsGroup.add(buildCustomPropMesh(p, p.id === selectedPropId));
    });
  };

  const updateDynamicEffects = (
    elapsed: number,
    activeStage: string,
    reworkCount: number,
    reducedMotion: boolean
  ) => {
    const stage = activeStage.toLowerCase();
    const speedMul = reducedMotion ? 0.25 : 1.0;

    // Rotate Strategy Command Podium ring
    corePillarRing.rotation.z = elapsed * 0.5 * speedMul;

    // Hover courier drones gently
    if (!reducedMotion) {
      droneLeft.position.y = 1.55 + Math.sin(elapsed * 2.2) * 0.14;
      droneLeft.rotation.y = 0.65 + Math.sin(elapsed * 0.8) * 0.22;
      droneRight.position.y = 1.55 + Math.cos(elapsed * 2.0) * 0.14;
      droneRight.rotation.y = -0.65 + Math.cos(elapsed * 0.75) * 0.22;
    }

    // Highlight active OODA fiber-optic conduit & slide packet orbs
    conduits.forEach((conduit) => {
      const isHot =
        (conduit.id === 'strategy_to_code' &&
          (stage === 'observe' || stage === 'orient')) ||
        (conduit.id === 'code_to_qa' && stage === 'decide') ||
        (conduit.id === 'qa_to_strategy' &&
          (stage === 'act' || stage === 'awaiting_approval' || stage === 'completed'));

      conduit.tubeMat.opacity = isHot ? 0.9 : 0.35;
      const rate = conduit.speed * (isHot ? 1.85 : 0.85) * speedMul;

      conduit.pulses.forEach((orb, idx) => {
        const t = (elapsed * rate + idx * 0.5) % 1;
        conduit.curve.getPointAt(t, orb.position);
        const s = isHot ? 1.25 : 0.85;
        orb.scale.setScalar(s);
      });
    });

    // Subtle QA PASSED vs FAILED badge emphasis based on real rework/halted state
    const hasFailure = stage === 'halted' || reworkCount > 0;
    passedBadgeMat.opacity = hasFailure ? 0.45 : 0.96;
    failedBadgeMat.opacity = hasFailure ? 0.96 : 0.28;
    if (!reducedMotion) {
      passedBadge.position.y = 2.25 + Math.sin(elapsed * 1.8) * 0.05;
      failedBadge.position.y = 2.15 + Math.cos(elapsed * 1.9) * 0.05;
    }

    // Subtle server rack LED telemetry flicker
    if (!reducedMotion) {
      serverLeds.forEach((led, idx) => {
        const active = Math.sin(elapsed * 3.2 + idx * 1.7) > -0.35;
        led.visible = active;
      });
    }
  };

  const dispose = () => {
    disposeObjectSubtree(group);
    scene.remove(group);
    scene.remove(ambientLight);
    scene.remove(keyLight);
    scene.remove(fillLight);
  };

  return {
    group,
    customPropsGroup,
    buildGhostRing,
    ambientLight,
    keyLight,
    fillLight,
    corePillarRing,
    handoffOrb,
    zoneFloorRings,
    setLighting,
    updateKanbanWall,
    setBuildModeOverlay,
    syncCustomProps,
    updateDynamicEffects,
    dispose,
  };
}
