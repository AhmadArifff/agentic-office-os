export type PixelFxPresetId =
  | 'cyber_spark'
  | 'qa_pulse'
  | 'rework_ember'
  | 'data_orb_trail'
  | 'level_up_halo';

export type PixelFxPaletteId = 'cyber' | 'ice' | 'emerald' | 'ember' | 'gold' | 'volt';

export interface PixelFxPresetMeta {
  id: PixelFxPresetId;
  label: string;
  summary: string;
  defaultPalette: PixelFxPaletteId;
  fps: number;
}

export const PIXELFX_PRESETS: PixelFxPresetMeta[] = [
  {
    id: 'cyber_spark',
    label: 'Cyber Spark Burst',
    summary: 'Percikan energi radial saat agen memulai fase Observe atau Compile.',
    defaultPalette: 'cyber',
    fps: 12,
  },
  {
    id: 'qa_pulse',
    label: 'QA Vault Shield Ring',
    summary: 'Cincin pulsa verifikasi saat Reviewer menandai tugas QA_PASSED.',
    defaultPalette: 'emerald',
    fps: 12,
  },
  {
    id: 'rework_ember',
    label: 'Circuit Breaker Nova',
    summary: 'Ledakan bara sinyal saat Circuit Breaker atau rework aktif.',
    defaultPalette: 'ember',
    fps: 12,
  },
  {
    id: 'data_orb_trail',
    label: 'Handoff Orb Stream',
    summary: 'Jejak partikel direksional untuk kurir handoff antar zona 3D.',
    defaultPalette: 'ice',
    fps: 12,
  },
  {
    id: 'level_up_halo',
    label: 'Agent Loadout Halo',
    summary: 'Pilar partikel naik saat skill baru atau avatar kustom dipasang.',
    defaultPalette: 'gold',
    fps: 12,
  },
];

// 5-step color ramp [deep, mid-dark, primary, bright, hot white] per pixelfx style
export const PIXELFX_PALETTES: Record<PixelFxPaletteId, [string, string, string, string, string]> = {
  cyber: ['#082F49', '#0284C7', '#38BDF8', '#BAE6FD', '#FFFFFF'],
  ice: ['#172554', '#1D4ED8', '#60A5FA', '#DBEAFE', '#FFFFFF'],
  emerald: ['#022C22', '#059669', '#10B981', '#A7F3D0', '#FFFFFF'],
  ember: ['#450A0A', '#DC2626', '#F43F5E', '#FDA4AF', '#FFF1F2'],
  gold: ['#451A03', '#D97706', '#F59E0B', '#FDE68A', '#FFFBEB'],
  volt: ['#1E1B4B', '#4338CA', '#818CF8', '#E0E7FF', '#FFFFFF'],
};

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

// Ordered 4x4 Bayer matrix for authentic pixelfx dithered falloff
const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export interface PixelFxFrameBuffer {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

/**
 * Renders one deterministic frame of a dual-buffer (color + additive light) procedural pixel effect.
 * Zero Math.random() calls: identical seed + frameIndex guarantees identical sprite sheet output.
 */
export function renderPixelFxFrame(params: {
  preset: PixelFxPresetId;
  palette: PixelFxPaletteId;
  seed: number;
  frameIndex: number;
  totalFrames: number;
  size?: number;
}): PixelFxFrameBuffer {
  const size = params.size ?? 48;
  const rgba = new Uint8ClampedArray(size * size * 4);
  const ramp = PIXELFX_PALETTES[params.palette].map(hexToRgb);

  const colorIdx = new Int8Array(size * size).fill(-1);
  const lightBuf = new Float32Array(size * size);

  const t = params.totalFrames > 1 ? params.frameIndex / params.totalFrames : 0;
  const cx = Math.floor(size / 2);
  const cy = Math.floor(size / 2);

  const plot = (x: number, y: number, step: number, light: number) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= size || iy < 0 || iy >= size) return;
    const idx = iy * size + ix;
    if (step > colorIdx[idx]) {
      colorIdx[idx] = Math.min(4, Math.max(0, step));
    }
    lightBuf[idx] = Math.min(1, lightBuf[idx] + light);
  };

  const disc = (x0: number, y0: number, r: number, intensity: number, step: number) => {
    const minX = Math.floor(x0 - r);
    const maxX = Math.ceil(x0 + r);
    const minY = Math.floor(y0 - r);
    const maxY = Math.ceil(y0 + r);
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        if (px < 0 || px >= size || py < 0 || py >= size) continue;
        const d = Math.hypot(px - x0, py - y0);
        if (d > r) continue;
        const falloff = (1 - d / Math.max(0.5, r)) * intensity;
        const bayer = (BAYER_4X4[py & 3][px & 3] + 0.5) / 16;
        if (falloff > bayer) {
          plot(px, py, step, falloff * 0.65);
        }
      }
    }
  };

  const rng = mulberry32(params.seed * 7919 + 17);

  if (params.preset === 'cyber_spark' || params.preset === 'rework_ember') {
    // 1-frame white hero flash near impact, then ease-out particle burst
    const particleCount = params.preset === 'rework_ember' ? 22 : 16;
    if (params.frameIndex === 1) {
      disc(cx, cy, size * 0.2, 1.0, 4);
    }
    for (let i = 0; i < particleCount; i++) {
      const ang = rng() * Math.PI * 2;
      const spd = 0.28 + rng() * 0.62;
      const delay = rng() * 0.14;
      const life = 0.55 + rng() * 0.4;
      const localT = (t - delay) / life;
      if (localT < 0 || localT > 1) continue;
      const easeOut = 1 - Math.pow(1 - localT, 3);
      const dist = easeOut * spd * (size * 0.46);
      const grav = params.preset === 'rework_ember' ? localT * localT * 5 : 0;
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist + grav;
      const step = localT < 0.2 ? 4 : localT < 0.55 ? 3 : localT < 0.8 ? 2 : 1;
      disc(px, py, localT < 0.3 ? 2.4 : 1.3, 1 - localT * 0.85, step);
      // Tail pixel
      plot(px - Math.cos(ang) * 1.4, py - Math.sin(ang) * 1.4, Math.max(0, step - 1), 0.25);
    }
  } else if (params.preset === 'qa_pulse') {
    const easeOut = 1 - Math.pow(1 - t, 2.5);
    const radius = 3 + easeOut * (size * 0.39);
    const alphaScale = 1 - Math.pow(t, 1.8);
    if (alphaScale > 0.04) {
      const steps = Math.max(24, Math.round(radius * 7));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const rx = cx + Math.cos(a) * radius;
        const ry = cy + Math.sin(a) * radius;
        const step = t < 0.25 ? 4 : t < 0.65 ? 3 : 2;
        disc(rx, ry, t < 0.3 ? 2.0 : 1.3, alphaScale, step);
      }
      if (t < 0.35) {
        disc(cx, cy, (1 - t / 0.35) * (size * 0.18), 0.9, 4);
      }
    }
  } else if (params.preset === 'data_orb_trail') {
    const headX = 6 + t * (size - 12);
    const headY = cy + Math.sin(t * Math.PI * 4) * 4;
    disc(headX, headY, 4.2, 1.0, 4);
    for (let k = 1; k <= 12; k++) {
      const lag = k * 0.038;
      const kt = Math.max(0, t - lag);
      const tx = 6 + kt * (size - 12);
      const ty = cy + Math.sin(kt * Math.PI * 4) * 4 + (rng() - 0.5) * 4;
      if (t > lag) {
        const step = k < 4 ? 3 : k < 8 ? 2 : 1;
        disc(tx, ty, Math.max(1.0, 3.2 - k * 0.2), Math.max(0.15, 1 - k * 0.07), step);
      }
    }
  } else {
    // level_up_halo: seamless rising orbital sparkles
    const baseY = size - 8;
    disc(cx, baseY, 6, 0.75, 2);
    for (let i = 0; i < 14; i++) {
      const phaseOffset = rng();
      const pT = (t + phaseOffset) % 1;
      const angle = pT * Math.PI * 4 + i;
      const r = 6 + (1 - pT) * 7;
      const px = cx + Math.cos(angle) * r;
      const py = baseY - pT * (size - 14);
      const intensity = Math.sin(pT * Math.PI);
      const step = intensity > 0.8 ? 4 : intensity > 0.45 ? 3 : 2;
      disc(px, py, 1.6, intensity, step);
    }
  }

  for (let i = 0; i < size * size; i++) {
    const cStep = colorIdx[i];
    const glow = lightBuf[i];
    if (cStep < 0 && glow <= 0.04) continue;

    const baseRgb = cStep >= 0 ? ramp[cStep] : ramp[2];
    const boost = Math.round(glow * 70);
    const r = Math.min(255, baseRgb[0] + boost);
    const g = Math.min(255, baseRgb[1] + boost);
    const b = Math.min(255, baseRgb[2] + boost);
    const a = cStep >= 0 ? 255 : Math.min(255, Math.round(glow * 210));

    rgba[i * 4] = r;
    rgba[i * 4 + 1] = g;
    rgba[i * 4 + 2] = b;
    rgba[i * 4 + 3] = a;
  }

  return { width: size, height: size, rgba };
}

export function buildAsepriteSpriteSheetMeta(params: {
  preset: PixelFxPresetId;
  palette: PixelFxPaletteId;
  seed: number;
  frameCount: number;
  frameSize: number;
  fps: number;
}) {
  const frames: Record<
    string,
    {
      frame: { x: number; y: number; w: number; h: number };
      sourceSize: { w: number; h: number };
      duration: number;
    }
  > = {};
  const durationMs = Math.round(1000 / Math.max(1, params.fps));

  for (let i = 0; i < params.frameCount; i++) {
    frames[`${params.preset}_${i}.png`] = {
      frame: {
        x: i * params.frameSize,
        y: 0,
        w: params.frameSize,
        h: params.frameSize,
      },
      sourceSize: { w: params.frameSize, h: params.frameSize },
      duration: durationMs,
    };
  }

  return {
    frames,
    meta: {
      app: 'agentic-office-os/pixelfx',
      version: '1.0',
      size: {
        w: params.frameCount * params.frameSize,
        h: params.frameSize,
      },
      pixelfx: {
        preset: params.preset,
        palette: params.palette,
        seed: params.seed,
        fps: params.fps,
        frameSize: params.frameSize,
        columns: params.frameCount,
        pivot: { x: 0.5, y: 0.5 },
      },
    },
  };
}
