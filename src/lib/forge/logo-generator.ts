export type LogoMarkTemplateId =
  | 'geometric_hex_node'
  | 'monogram_split_a'
  | 'orbital_aperture'
  | 'grid_matrix_emblem';

export type LogoColorMode = 'brand' | 'monochrome_light' | 'monochrome_dark';

export interface LogoGenerationConfig {
  brandTitle: string;
  template: LogoMarkTemplateId;
  primaryHex: string;
  accentHex: string;
  colorMode: LogoColorMode;
  rotationDeg: 0 | 15 | 30 | 45;
}

export interface LogoAuditReport {
  passed: boolean;
  checks: Array<{ id: string; label: string; ok: boolean }>;
  elementCount: number;
  uniqueColors: number;
}

function sanitizeHexColor(raw: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(raw.trim()) ? raw.trim().toUpperCase() : fallback;
}

function escapeXmlText(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates an audited geometric SVG brand mark (viewBox="0 0 256 256")
 * strictly adhering to logo-design engineering discipline: zero live <text>,
 * zero scripts, zero rasters/filters, pure clean vector geometry.
 */
export function buildAuditedLogoSvg(config: LogoGenerationConfig): string {
  const safeTitle = escapeXmlText(config.brandTitle.trim().slice(0, 48) || 'Agentic Office');
  const ink =
    config.colorMode === 'monochrome_dark'
      ? '#0B0F14'
      : config.colorMode === 'monochrome_light'
      ? '#ECF1F7'
      : sanitizeHexColor(config.primaryHex, '#ECF1F7');
  const accent =
    config.colorMode === 'brand'
      ? sanitizeHexColor(config.accentHex, '#38BDF8')
      : ink;

  const rot =
    config.rotationDeg === 0
      ? ''
      : ` transform="rotate(${config.rotationDeg} 128 128)"`;

  let bodyMarkup = '';

  if (config.template === 'geometric_hex_node') {
    bodyMarkup = [
      `  <g${rot}>`,
      `    <path d="M128 24 L218 76 L218 180 L128 232 L38 180 L38 76 Z M128 56 L66 92 L66 164 L128 200 L190 164 L190 92 Z" fill="${ink}" fill-rule="evenodd" />`,
      `    <polygon points="128,82 168,105 168,151 128,174 88,151 88,105" fill="${accent}" />`,
      `    <circle cx="128" cy="128" r="18" fill="#0B0F14" />`,
      `  </g>`,
    ].join('\n');
  } else if (config.template === 'monogram_split_a') {
    bodyMarkup = [
      `  <g${rot}>`,
      `    <path d="M128 28 L224 220 L182 220 L128 108 L74 220 L32 220 Z" fill="${ink}" />`,
      `    <polygon points="128,144 156,202 100,202" fill="${accent}" />`,
      `    <rect x="118" y="28" width="20" height="44" rx="4" fill="${accent}" />`,
      `  </g>`,
    ].join('\n');
  } else if (config.template === 'orbital_aperture') {
    bodyMarkup = [
      `  <g${rot}>`,
      `    <path d="M128 26 A102 102 0 1 1 56 200 L82 174 A66 66 0 1 0 128 62 Z" fill="${ink}" />`,
      `    <path d="M62 72 A92 92 0 0 1 196 64 L170 90 A56 56 0 0 0 88 96 Z" fill="${accent}" />`,
      `    <circle cx="128" cy="128" r="24" fill="${accent}" />`,
      `  </g>`,
    ].join('\n');
  } else {
    bodyMarkup = [
      `  <g${rot}>`,
      `    <rect x="40" y="40" width="50" height="50" rx="10" fill="${ink}" />`,
      `    <rect x="103" y="40" width="50" height="50" rx="10" fill="${ink}" />`,
      `    <rect x="166" y="40" width="50" height="50" rx="10" fill="${accent}" />`,
      `    <rect x="40" y="103" width="50" height="50" rx="10" fill="${ink}" />`,
      `    <circle cx="128" cy="128" r="24" fill="${accent}" />`,
      `    <rect x="166" y="103" width="50" height="50" rx="10" fill="${ink}" />`,
      `    <rect x="40" y="166" width="50" height="50" rx="10" fill="${accent}" />`,
      `    <rect x="103" y="166" width="50" height="50" rx="10" fill="${ink}" />`,
      `    <rect x="166" y="166" width="50" height="50" rx="10" fill="${ink}" />`,
      `  </g>`,
    ].join('\n');
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256" role="img" aria-label="${safeTitle}">`,
    `  <title>${safeTitle}</title>`,
    bodyMarkup,
    `</svg>`,
  ].join('\n');
}

/**
 * Deterministic structural + security audit modeled on skills/logo-design/scripts/svg_audit.py.
 */
export function auditLogoSvg(svg: string): LogoAuditReport {
  const hasTextTag = /<text[\s>]/i.test(svg);
  const hasScriptOrHandler =
    /<script[\s>]/i.test(svg) || /\son[a-z]+\s*=/i.test(svg) || /javascript:/i.test(svg);
  const hasRasterOrForeign = /<(image|foreignObject|iframe)[\s>]/i.test(svg);
  const hasFilterOrGradient = /<(filter|linearGradient|radialGradient)[\s>]/i.test(svg);
  const hasViewBox = /viewBox="0 0 256 256"/.test(svg);

  const shapeMatches = svg.match(/<(path|circle|rect|polygon|polyline|ellipse|line)\b/gi) ?? [];
  const hexColors = new Set(
    (svg.match(/#[0-9a-fA-F]{6}/g) ?? []).map((c) => c.toUpperCase())
  );

  const checks = [
    { id: 'no-text', label: '0 live <text> (konstruksi vektor murni)', ok: !hasTextTag },
    { id: 'no-script', label: 'Bebas <script> & inline event handler', ok: !hasScriptOrHandler },
    { id: 'no-raster', label: '0 raster <image> & <foreignObject>', ok: !hasRasterOrForeign },
    { id: 'flat-tone', label: '0 filter/gradient blur (aman 16px)', ok: !hasFilterOrGradient },
    { id: 'grid-256', label: 'Kanvas presisi viewBox="0 0 256 256"', ok: hasViewBox },
    { id: 'max-colors', label: `Maks 3 warna datar (${hexColors.size} terdeteksi)`, ok: hexColors.size <= 3 },
  ];

  return {
    passed: checks.every((c) => c.ok),
    checks,
    elementCount: shapeMatches.length,
    uniqueColors: hexColors.size,
  };
}
