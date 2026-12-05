export const OFFICE_PROP_TYPES = [
  'holo_table',
  'server_rack',
  'kanban_kiosk',
  'bio_pod',
  'drone_dock',
  'workstation_pod',
] as const;

export type OfficePropType = (typeof OFFICE_PROP_TYPES)[number];

export interface PlacedOfficeProp {
  id: string;
  type: OfficePropType;
  x: number;
  z: number;
  rotY: number;
  accentHex: string;
}

export interface OfficePropCatalogItem {
  type: OfficePropType;
  label: string;
  shortLabel: string;
  accentHex: string;
  desc: string;
}

export const MAX_CUSTOM_PROPS = 24;

export const FLOOR_BOUNDS = {
  minX: -8.5,
  maxX: 8.5,
  minZ: -6.5,
  maxZ: 6.5,
} as const;

export const OFFICE_PROP_CATALOG: OfficePropCatalogItem[] = [
  {
    type: 'holo_table',
    label: 'Meja Hologram',
    shortLabel: 'Holo Table',
    accentHex: '#38BDF8',
    desc: 'Meja taktis bundar dengan proyektor cincin holografik.',
  },
  {
    type: 'server_rack',
    label: 'Rak Server LED',
    shortLabel: 'Server Rack',
    accentHex: '#60A5FA',
    desc: 'Kabinet server AI ber-LED indikator telemetri.',
  },
  {
    type: 'kanban_kiosk',
    label: 'Kios Kanban Mini',
    shortLabel: 'Kanban Kiosk',
    accentHex: '#C084FC',
    desc: 'Papan status vertikal bergerak untuk tim QA & Sprint.',
  },
  {
    type: 'bio_pod',
    label: 'Tanaman Bio-Pod',
    shortLabel: 'Bio Pod',
    accentHex: '#10B981',
    desc: 'Pot arsitektural hijau untuk keseimbangan visual studio.',
  },
  {
    type: 'drone_dock',
    label: 'Dock Drone Kurir',
    shortLabel: 'Drone Dock',
    accentHex: '#F59E0B',
    desc: 'Landasan pengisian daya drone pengiriman artefak.',
  },
  {
    type: 'workstation_pod',
    label: 'Pod Workstation',
    shortLabel: 'Workstation',
    accentHex: '#38BDF8',
    desc: 'Meja kerja dual-monitor ekstra untuk roster agen aktif.',
  },
];

const ACCENT_BY_TYPE: Record<OfficePropType, string> = OFFICE_PROP_CATALOG.reduce(
  (acc, item) => {
    acc[item.type] = item.accentHex;
    return acc;
  },
  {} as Record<OfficePropType, string>
);

export function isValidOfficePropType(val: unknown): val is OfficePropType {
  return (
    typeof val === 'string' &&
    (OFFICE_PROP_TYPES as readonly string[]).includes(val)
  );
}

export function snapToOfficeGrid(value: number, min: number, max: number): number {
  const snapped = Math.round(value * 2) / 2;
  return Math.max(min, Math.min(max, snapped));
}

export function sanitizePlacedProps(raw: unknown): PlacedOfficeProp[] {
  if (!Array.isArray(raw)) return [];
  const result: PlacedOfficeProp[] = [];
  const seenIds = new Set<string>();

  for (const item of raw) {
    if (result.length >= MAX_CUSTOM_PROPS) break;
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 48) : '';
    if (!id || seenIds.has(id)) continue;
    if (!isValidOfficePropType(obj.type)) continue;
    if (typeof obj.x !== 'number' || !Number.isFinite(obj.x)) continue;
    if (typeof obj.z !== 'number' || !Number.isFinite(obj.z)) continue;

    const x = snapToOfficeGrid(obj.x, FLOOR_BOUNDS.minX, FLOOR_BOUNDS.maxX);
    const z = snapToOfficeGrid(obj.z, FLOOR_BOUNDS.minZ, FLOOR_BOUNDS.maxZ);
    const rawRot =
      typeof obj.rotY === 'number' && Number.isFinite(obj.rotY) ? obj.rotY : 0;
    const quadrant = ((Math.round(rawRot / (Math.PI / 2)) % 4) + 4) % 4;
    const rotY = Number((quadrant * (Math.PI / 2)).toFixed(4));

    seenIds.add(id);
    result.push({
      id,
      type: obj.type,
      x,
      z,
      rotY,
      accentHex: ACCENT_BY_TYPE[obj.type],
    });
  }

  return result;
}
