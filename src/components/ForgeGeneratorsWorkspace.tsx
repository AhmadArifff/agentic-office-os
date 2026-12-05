'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FolderArchive,
  GitBranch,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  PenTool,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { FULL_24_ROSTER, SkinPackId } from '@/data/roster';
import type { WorkspaceRosterItem } from '@/components/command/AgentStatusRail';
import {
  PIXELFX_PALETTES,
  PIXELFX_PRESETS,
  PixelFxPaletteId,
  PixelFxPresetId,
  buildAsepriteSpriteSheetMeta,
  renderPixelFxFrame,
} from '@/lib/forge/pixelfx-engine';
import {
  LogoColorMode,
  LogoMarkTemplateId,
  auditLogoSvg,
  buildAuditedLogoSvg,
} from '@/lib/forge/logo-generator';
import {
  ArchDiagramTemplateId,
  buildArchitectureDiagram,
  renderArchitectureDiagramSvg,
} from '@/lib/forge/architecture-diagram';

export interface SavedForgeArtifactItem {
  id: string;
  generator: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string | null;
  downloadUrl: string;
  inlineUrl: string;
  createdAt: string;
}

interface ForgeGeneratorsWorkspaceProps {
  authenticated: boolean;
  hasGeminiByok: boolean;
  workspaceName: string;
  activeFloorCount: number;
  activeSkinPack: SkinPackId;
  rosterItems: WorkspaceRosterItem[];
  onOpenVaultModal?: () => void;
}

type GeneratorToolTab = 'pixelfx' | 'logo' | 'apose' | 'diagram';

interface TurnaroundResponse {
  mode: 'image_png' | 'gemini_spec_md' | 'offline_bundle';
  keyConfigured: boolean;
  note: string;
  model?: string;
  estimatedCostMicros?: number;
  specMarkdown?: string;
  trellisPrompt: string;
  hunyuanPrompt: string;
  vroidRecipe: string;
  artifact: SavedForgeArtifactItem | null;
  error?: string;
}

function downloadClientBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function ForgeGeneratorsWorkspace({
  authenticated,
  hasGeminiByok,
  workspaceName,
  activeFloorCount,
  activeSkinPack,
  rosterItems,
  onOpenVaultModal,
}: ForgeGeneratorsWorkspaceProps) {
  const [toolTab, setToolTab] = useState<GeneratorToolTab>('pixelfx');
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [savingArtifact, setSavingArtifact] = useState<boolean>(false);
  const [savedArtifacts, setSavedArtifacts] = useState<SavedForgeArtifactItem[]>([]);
  const [loadingArtifacts, setLoadingArtifacts] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // ---------------- 1. PixelFX State ----------------
  const [fxPreset, setFxPreset] = useState<PixelFxPresetId>('cyber_spark');
  const [fxPalette, setFxPalette] = useState<PixelFxPaletteId>('cyber');
  const [fxFrames, setFxFrames] = useState<number>(12);
  const [fxSeed, setFxSeed] = useState<number>(404);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sheetCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // ---------------- 2. Logo SVG State ----------------
  const [logoTitle, setLogoTitle] = useState<string>(
    workspaceName || 'Agentic Office'
  );
  const [logoTemplate, setLogoTemplate] = useState<LogoMarkTemplateId>(
    'geometric_hex_node'
  );
  const [logoPrimaryHex, setLogoPrimaryHex] = useState<string>('#ECF1F7');
  const [logoAccentHex, setLogoAccentHex] = useState<string>('#38BDF8');
  const [logoColorMode, setLogoColorMode] = useState<LogoColorMode>('brand');
  const [logoRot, setLogoRot] = useState<0 | 15 | 30 | 45>(0);

  // ---------------- 3. A-Pose Turnaround State ----------------
  const [aposeRoleId, setAposeRoleId] = useState<string>('backend-engineer');
  const [aposeStylePack, setAposeStylePack] = useState<SkinPackId>(activeSkinPack);
  const [aposePrompt, setAposePrompt] = useState<string>(
    'jaket modular cyber slate gelap dengan aksen garis biru #38BDF8 dan visor AR ringan'
  );
  const [aposeBusy, setAposeBusy] = useState<boolean>(false);
  const [aposeResult, setAposeResult] = useState<TurnaroundResponse | null>(null);

  // ---------------- 4. Architecture Diagram State ----------------
  const [diagTemplate, setDiagTemplate] = useState<ArchDiagramTemplateId>(
    'workspace_live_stack'
  );

  const loadSavedForgeArtifacts = useCallback(async () => {
    if (!authenticated) {
      setSavedArtifacts([]);
      return;
    }
    setLoadingArtifacts(true);
    try {
      const res = await fetch('/api/forge/artifacts', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { artifacts?: SavedForgeArtifactItem[] };
      if (data.artifacts) setSavedArtifacts(data.artifacts);
    } catch {
      // Keep UI responsive on offline check
    } finally {
      setLoadingArtifacts(false);
    }
  }, [authenticated]);

  useEffect(() => {
    void loadSavedForgeArtifacts();
  }, [loadSavedForgeArtifacts]);

  const handleCopyText = (key: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  // Pre-render full PixelFX sprite strip + loop live preview canvas at 12 fps
  useEffect(() => {
    if (toolTab !== 'pixelfx') return;
    const frameSize = 48;
    const frames = Array.from({ length: fxFrames }, (_, i) =>
      renderPixelFxFrame({
        preset: fxPreset,
        palette: fxPalette,
        seed: fxSeed,
        frameIndex: i,
        totalFrames: fxFrames,
        size: frameSize,
      })
    );

    const sheet = sheetCanvasRef.current;
    if (sheet) {
      sheet.width = frameSize * fxFrames;
      sheet.height = frameSize;
      const sctx = sheet.getContext('2d');
      if (sctx) {
        sctx.imageSmoothingEnabled = false;
        sctx.clearRect(0, 0, sheet.width, sheet.height);
        frames.forEach((f, idx) => {
          const imgData = new ImageData(
            new Uint8ClampedArray(f.rgba),
            frameSize,
            frameSize
          );
          sctx.putImageData(imgData, idx * frameSize, 0);
        });
      }
    }

    let cursor = 0;
    const timer = window.setInterval(() => {
      const cv = previewCanvasRef.current;
      if (!cv) return;
      if (cv.width !== frameSize || cv.height !== frameSize) {
        cv.width = frameSize;
        cv.height = frameSize;
      }
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      const f = frames[cursor % frames.length];
      const imgData = new ImageData(
        new Uint8ClampedArray(f.rgba),
        frameSize,
        frameSize
      );
      ctx.putImageData(imgData, 0, 0);
      cursor = (cursor + 1) % frames.length;
    }, Math.round(1000 / 12));

    return () => window.clearInterval(timer);
  }, [fxFrames, fxPalette, fxPreset, fxSeed, toolTab]);

  const generatedLogoSvg = useMemo(
    () =>
      buildAuditedLogoSvg({
        brandTitle: logoTitle,
        template: logoTemplate,
        primaryHex: logoPrimaryHex,
        accentHex: logoAccentHex,
        colorMode: logoColorMode,
        rotationDeg: logoRot,
      }),
    [logoAccentHex, logoColorMode, logoPrimaryHex, logoRot, logoTemplate, logoTitle]
  );

  const logoAudit = useMemo(
    () => auditLogoSvg(generatedLogoSvg),
    [generatedLogoSvg]
  );

  const logoDataUri = useMemo(
    () => svgToDataUri(generatedLogoSvg),
    [generatedLogoSvg]
  );

  const builtDiagram = useMemo(
    () =>
      buildArchitectureDiagram({
        template: diagTemplate,
        workspaceName,
        activeFloorCount,
        authenticated,
        hasGeminiByok,
      }),
    [activeFloorCount, authenticated, diagTemplate, hasGeminiByok, workspaceName]
  );

  const diagramSvg = useMemo(
    () => renderArchitectureDiagramSvg(builtDiagram),
    [builtDiagram]
  );

  const diagramDataUri = useMemo(() => svgToDataUri(diagramSvg), [diagramSvg]);

  const effectiveRoleOptions = useMemo(
    () =>
      rosterItems.length > 0
        ? rosterItems.map((r) => ({ roleId: r.roleId, label: `${r.displayName} (${r.roleId})` }))
        : FULL_24_ROSTER.map((r) => ({ roleId: r.roleId, label: `${r.defaultName} (${r.roleId})` })),
    [rosterItems]
  );

  // Export handlers
  const handleSavePixelFxToWorkspace = async () => {
    const sheet = sheetCanvasRef.current;
    if (!sheet) return;
    const filenameBase = `${fxPreset}-${fxPalette}-${fxSeed}`;
    const metaJson = JSON.stringify(
      buildAsepriteSpriteSheetMeta({
        preset: fxPreset,
        palette: fxPalette,
        seed: fxSeed,
        frameCount: fxFrames,
        frameSize: 48,
        fps: 12,
      }),
      null,
      2
    );

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      sheet.toBlob((b) => resolve(b), 'image/png')
    );
    if (!pngBlob) return;

    if (!authenticated) {
      downloadClientBlob(pngBlob, `${filenameBase}.png`);
      downloadClientBlob(
        new Blob([metaJson], { type: 'application/json' }),
        `${filenameBase}.json`
      );
      setStatusMsg({
        ok: true,
        text: `Mode Demo: Sprite sheet ${filenameBase}.png + Aseprite .json diunduh lokal.`,
      });
      return;
    }

    setSavingArtifact(true);
    setStatusMsg(null);
    try {
      const form = new FormData();
      form.append('generator', 'pixelfx');
      form.append('mimeType', 'image/png');
      form.append('file', new File([pngBlob], `${filenameBase}.png`, { type: 'image/png' }));

      const resPng = await fetch('/api/forge/artifacts', {
        method: 'POST',
        body: form,
      });
      const dataPng = (await resPng.json()) as {
        error?: string;
        artifact?: SavedForgeArtifactItem;
      };
      if (!resPng.ok || !dataPng.artifact) {
        setStatusMsg({
          ok: false,
          text: dataPng.error ?? 'Gagal menyimpan PNG PixelFX.',
        });
        return;
      }

      const resJson = await fetch('/api/forge/artifacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          generator: 'pixelfx',
          filename: `${filenameBase}.json`,
          mimeType: 'application/json',
          content: metaJson,
        }),
      });
      const dataJson = (await resJson.json()) as { artifact?: SavedForgeArtifactItem };

      const newItems = [
        ...(dataJson.artifact ? [dataJson.artifact] : []),
        dataPng.artifact,
      ];
      setSavedArtifacts((prev) => [...newItems, ...prev]);
      setStatusMsg({
        ok: true,
        text: `Sprite sheet ${filenameBase}.png + metadata .json tersimpan ke workspace.`,
      });
    } finally {
      setSavingArtifact(false);
    }
  };

  const handleSaveSvgArtifact = async (
    generator: 'logo' | 'diagram',
    filename: string,
    svgContent: string
  ) => {
    if (!authenticated) {
      downloadClientBlob(
        new Blob([svgContent], { type: 'image/svg+xml' }),
        filename
      );
      setStatusMsg({
        ok: true,
        text: `Mode Demo: Berkas vektor ${filename} diunduh langsung ke perangkat Anda.`,
      });
      return;
    }

    setSavingArtifact(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/forge/artifacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          generator,
          filename,
          mimeType: 'image/svg+xml',
          content: svgContent,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        artifact?: SavedForgeArtifactItem;
      };
      if (!res.ok || !data.artifact) {
        setStatusMsg({
          ok: false,
          text: data.error ?? 'Gagal menyimpan berkas SVG ke workspace.',
        });
        return;
      }
      setSavedArtifacts((prev) => [data.artifact!, ...prev]);
      setStatusMsg({
        ok: true,
        text: `Berkas ${filename} tersimpan di Private Storage workspace.`,
      });
    } finally {
      setSavingArtifact(false);
    }
  };

  const handleGenerateTurnaround = async (mode: 'image' | 'spec') => {
    if (!authenticated) {
      setStatusMsg({
        ok: false,
        text: 'Masuk terlebih dahulu untuk memakai Gemini BYOK Vault; Anda tetap dapat menyalin prompt export di bawah.',
      });
      return;
    }
    setAposeBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/forge/turnaround', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roleId: aposeRoleId,
          stylePack: aposeStylePack,
          customPrompt: aposePrompt,
          mode,
        }),
      });
      const data = (await res.json()) as TurnaroundResponse;
      if (!res.ok) {
        setStatusMsg({
          ok: false,
          text: data.error ?? 'Gagal menghasilkan konsep A-Pose.',
        });
        return;
      }
      setAposeResult(data);
      if (data.artifact) {
        setSavedArtifacts((prev) => [data.artifact!, ...prev]);
      }
      setStatusMsg({
        ok: true,
        text: data.note,
      });
    } catch {
      setStatusMsg({
        ok: false,
        text: 'Gagal terhubung ke endpoint /api/forge/turnaround.',
      });
    } finally {
      setAposeBusy(false);
    }
  };

  const handleDeleteSavedArtifact = async (id: string) => {
    try {
      const res = await fetch(`/api/forge/artifacts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) return;
      setSavedArtifacts((prev) => prev.filter((item) => item.id !== id));
      setStatusMsg({
        ok: true,
        text: 'Artefak dihapus & berkas fisik dibersihkan dari disk lokal.',
      });
    } catch {
      // Ignore network failure
    }
  };

  return (
    <div className="space-y-6">
      {/* Tool Switcher Bar */}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <button
          type="button"
          onClick={() => setToolTab('pixelfx')}
          className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors ${
            toolTab === 'pixelfx'
              ? 'border-[#38BDF8] bg-[#18202C] text-[#ECF1F7]'
              : 'border-[#253041] bg-[#121720] text-[#9AA8BC] hover:border-[#3B4B64]'
          }`}
        >
          <Sparkles className="h-4 w-4 shrink-0 text-[#38BDF8]" />
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold">1. PixelFX VFX</div>
            <div className="truncate font-mono text-[10px] text-[#7A8A9F]">
              MIT Sprite Sheet
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setToolTab('logo')}
          className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors ${
            toolTab === 'logo'
              ? 'border-[#38BDF8] bg-[#18202C] text-[#ECF1F7]'
              : 'border-[#253041] bg-[#121720] text-[#9AA8BC] hover:border-[#3B4B64]'
          }`}
        >
          <PenTool className="h-4 w-4 shrink-0 text-[#10B981]" />
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold">2. Logo SVG</div>
            <div className="truncate font-mono text-[10px] text-[#7A8A9F]">
              Teraudit 16px
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setToolTab('apose')}
          className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors ${
            toolTab === 'apose'
              ? 'border-[#38BDF8] bg-[#18202C] text-[#ECF1F7]'
              : 'border-[#253041] bg-[#121720] text-[#9AA8BC] hover:border-[#3B4B64]'
          }`}
        >
          <ImageIcon className="h-4 w-4 shrink-0 text-[#F59E0B]" />
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold">3. A-Pose 3D</div>
            <div className="truncate font-mono text-[10px] text-[#7A8A9F]">
              Gemini BYOK + TRELLIS
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setToolTab('diagram')}
          className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors ${
            toolTab === 'diagram'
              ? 'border-[#38BDF8] bg-[#18202C] text-[#ECF1F7]'
              : 'border-[#253041] bg-[#121720] text-[#9AA8BC] hover:border-[#3B4B64]'
          }`}
        >
          <GitBranch className="h-4 w-4 shrink-0 text-[#60A5FA]" />
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold">4. Stack Diagram</div>
            <div className="truncate font-mono text-[10px] text-[#7A8A9F]">
              Archify + Mermaid
            </div>
          </div>
        </button>
      </div>

      {statusMsg && (
        <div
          role="status"
          className={`rounded-md border px-3.5 py-2.5 text-xs ${
            statusMsg.ok
              ? 'border-[#10B981]/50 bg-[#0D211B] text-[#6EE7B7]'
              : 'border-[#F43F5E]/60 bg-[#1F1218] text-[#FECDD3]'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* TOOL 1: PIXELFX PROCEDURAL VFX GENERATOR */}
      {toolTab === 'pixelfx' && (
        <section className="grid grid-cols-1 gap-4 rounded-lg border border-[#253041] bg-[#121720] p-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div>
              <h2 className="text-sm font-semibold text-[#ECF1F7]">
                PixelFX Procedural VFX Generator (48x48 Dual-Buffer)
              </h2>
              <p className="mt-1 text-xs text-[#9AA8BC]">
                Efek pixel deterministik tanpa aset eksternal (pola Bayer 4x4 dither + buffer cahaya).
              </p>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#9AA8BC]">
                Preset Efek
              </label>
              <div className="mt-1.5 space-y-1.5">
                {PIXELFX_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setFxPreset(p.id);
                      setFxPalette(p.defaultPalette);
                    }}
                    className={`w-full rounded-md border px-3 py-2 text-left transition-colors ${
                      fxPreset === p.id
                        ? 'border-[#38BDF8] bg-[#18202C] text-[#ECF1F7]'
                        : 'border-[#253041] bg-[#0F141C] text-[#9AA8BC] hover:border-[#3B4B64]'
                    }`}
                  >
                    <div className="text-xs font-semibold">{p.label}</div>
                    <div className="mt-0.5 text-[11px] text-[#7A8A9F]">{p.summary}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-[#9AA8BC]">
                Palet 5-Step Color Ramp
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {(Object.keys(PIXELFX_PALETTES) as PixelFxPaletteId[]).map((pal) => (
                  <button
                    key={pal}
                    type="button"
                    onClick={() => setFxPalette(pal)}
                    className={`flex items-center justify-between rounded border px-2 py-1.5 font-mono text-[11px] ${
                      fxPalette === pal
                        ? 'border-[#38BDF8] bg-[#18202C] text-[#ECF1F7]'
                        : 'border-[#253041] bg-[#0F141C] text-[#9AA8BC]'
                    }`}
                  >
                    <span>{pal}</span>
                    <span
                      className="h-3 w-3 rounded-sm"
                      style={{ backgroundColor: PIXELFX_PALETTES[pal][2] }}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="fxFramesInput"
                  className="block font-mono text-[10px] uppercase tracking-wider text-[#9AA8BC]"
                >
                  Jumlah Frame
                </label>
                <select
                  id="fxFramesInput"
                  value={fxFrames}
                  onChange={(e) => setFxFrames(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-[#253041] bg-[#18202C] px-2.5 py-1.5 font-mono text-xs text-[#ECF1F7]"
                >
                  <option value={8}>8 frames</option>
                  <option value={12}>12 frames (12 fps)</option>
                  <option value={16}>16 frames</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="fxSeedInput"
                  className="block font-mono text-[10px] uppercase tracking-wider text-[#9AA8BC]"
                >
                  Seed PRNG
                </label>
                <div className="mt-1 flex gap-1">
                  <input
                    id="fxSeedInput"
                    type="number"
                    min={1}
                    max={99999}
                    value={fxSeed}
                    onChange={(e) =>
                      setFxSeed(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-full rounded border border-[#253041] bg-[#18202C] px-2.5 py-1.5 font-mono text-xs text-[#ECF1F7]"
                  />
                  <button
                    type="button"
                    title="Acak seed baru"
                    onClick={() => setFxSeed((s) => ((s * 37 + 13) % 9000) + 100)}
                    className="rounded border border-[#253041] bg-[#18202C] px-2 text-[#9AA8BC] hover:text-[#38BDF8]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={savingArtifact}
              onClick={() => void handleSavePixelFxToWorkspace()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0B0F14] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {savingArtifact ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>
                {authenticated
                  ? 'Simpan Sprite Sheet PNG + Aseprite JSON'
                  : 'Unduh Sprite Sheet PNG + Aseprite JSON'}
              </span>
            </button>
          </div>

          <div className="flex flex-col justify-between space-y-4 lg:col-span-7">
            <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-[#253041] bg-[#0B0F14] p-6">
              <div className="mb-3 font-mono text-[10px] uppercase tracking-wider text-[#9AA8BC]">
                Live Loop Preview (4x Upscale Nearest-Neighbor)
              </div>
              <canvas
                ref={previewCanvasRef}
                width={48}
                height={48}
                style={{ imageRendering: 'pixelated' }}
                className="h-44 w-44 rounded border border-[#253041] bg-[#0F141C]"
              />
            </div>

            <div className="rounded-lg border border-[#253041] bg-[#0B0F14] p-3">
              <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-[#9AA8BC]">
                <span>SPRITE SHEET STRIP ({fxFrames}x 48px)</span>
                <span>{fxFrames * 48}x48 px PNG</span>
              </div>
              <div className="overflow-x-auto pb-1">
                <canvas
                  ref={sheetCanvasRef}
                  height={48}
                  style={{ imageRendering: 'pixelated' }}
                  className="h-14 rounded border border-[#253041] bg-[#121720]"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TOOL 2: LOGO DESIGN AUDITED VECTOR GENERATOR */}
      {toolTab === 'logo' && (
        <section className="grid grid-cols-1 gap-4 rounded-lg border border-[#253041] bg-[#121720] p-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div>
              <h2 className="text-sm font-semibold text-[#ECF1F7]">
                Logo Vector Forge &amp; SVG Structural Audit
              </h2>
              <p className="mt-1 text-xs text-[#9AA8BC]">
                Kontruksi simbol murni tanpa live &lt;text&gt;, diuji pada ukuran favicon 16px, 32px, dan 64px.
              </p>
            </div>

            <div>
              <label
                htmlFor="logoBrandTitle"
                className="block font-mono text-[10px] uppercase tracking-wider text-[#9AA8BC]"
              >
                Nama Brand / Title
              </label>
              <input
                id="logoBrandTitle"
                type="text"
                maxLength={48}
                value={logoTitle}
                onChange={(e) => setLogoTitle(e.target.value)}
                className="mt-1 w-full rounded border border-[#253041] bg-[#18202C] px-3 py-1.5 text-sm text-[#ECF1F7]"
              />
            </div>

            <div>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-[#9AA8BC]">
                Arsitektur Simbol
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'geometric_hex_node', label: 'Hex Node Core' },
                    { id: 'monogram_split_a', label: 'Split Chevron A' },
                    { id: 'orbital_aperture', label: 'OODA Aperture' },
                    { id: 'grid_matrix_emblem', label: '3x3 Matrix Grid' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setLogoTemplate(t.id)}
                    className={`rounded border px-2.5 py-2 text-left text-xs transition-colors ${
                      logoTemplate === t.id
                        ? 'border-[#38BDF8] bg-[#18202C] font-semibold text-[#ECF1F7]'
                        : 'border-[#253041] bg-[#0F141C] text-[#9AA8BC]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-mono text-[10px] text-[#9AA8BC]">
                  Mode Warna
                </label>
                <select
                  value={logoColorMode}
                  onChange={(e) =>
                    setLogoColorMode(e.target.value as LogoColorMode)
                  }
                  className="mt-1 w-full rounded border border-[#253041] bg-[#18202C] px-2 py-1.5 text-xs text-[#ECF1F7]"
                >
                  <option value="brand">Brand 2-Tone</option>
                  <option value="monochrome_light">Mono Light</option>
                  <option value="monochrome_dark">Mono Dark</option>
                </select>
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#9AA8BC]">
                  Ink Primary
                </label>
                <input
                  type="color"
                  value={logoPrimaryHex}
                  onChange={(e) => setLogoPrimaryHex(e.target.value)}
                  className="mt-1 h-8 w-full cursor-pointer rounded border border-[#253041] bg-[#18202C] p-0.5"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#9AA8BC]">
                  Accent
                </label>
                <input
                  type="color"
                  value={logoAccentHex}
                  onChange={(e) => setLogoAccentHex(e.target.value)}
                  className="mt-1 h-8 w-full cursor-pointer rounded border border-[#253041] bg-[#18202C] p-0.5"
                />
              </div>
            </div>

            <div>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-[#9AA8BC]">
                Sudut Grid Ketat
              </span>
              <div className="mt-1.5 flex gap-1.5">
                {([0, 15, 30, 45] as const).map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => setLogoRot(deg)}
                    className={`rounded border px-3 py-1 font-mono text-xs ${
                      logoRot === deg
                        ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                        : 'border-[#253041] bg-[#18202C] text-[#9AA8BC]'
                    }`}
                  >
                    {deg} deg
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={savingArtifact}
                onClick={() =>
                  void handleSaveSvgArtifact(
                    'logo',
                    `${logoTemplate}.svg`,
                    generatedLogoSvg
                  )
                }
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#38BDF8] px-3 py-2 text-xs font-semibold text-[#0B0F14] hover:opacity-90 disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{authenticated ? 'Simpan SVG ke Workspace' : 'Unduh .svg'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyText('logo-svg', generatedLogoSvg)}
                className="inline-flex items-center gap-1 rounded-md border border-[#253041] bg-[#18202C] px-3 py-2 text-xs text-[#ECF1F7] hover:border-[#38BDF8]"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{copiedKey === 'logo-svg' ? 'Disalin' : 'Salin SVG'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            {/* Dark vs Light + Small-size 64/32/16px strip */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col items-center justify-center rounded-lg border border-[#253041] bg-[#0B0F14] p-5">
                <span className="mb-2 font-mono text-[10px] uppercase text-[#7A8A9F]">
                  Surface Gelap (#0B0F14)
                </span>
                <img
                  src={logoDataUri}
                  alt={logoTitle}
                  className="h-32 w-32 object-contain"
                />
              </div>
              <div className="flex flex-col items-center justify-center rounded-lg border border-[#253041] bg-[#ECF1F7] p-5">
                <span className="mb-2 font-mono text-[10px] uppercase text-[#475569]">
                  Surface Terang (#ECF1F7)
                </span>
                <img
                  src={logoDataUri}
                  alt={`${logoTitle} light`}
                  className="h-32 w-32 object-contain"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#253041] bg-[#0B0F14] px-4 py-3">
              <span className="font-mono text-[10px] uppercase text-[#9AA8BC]">
                Scale Legibility Test:
              </span>
              <div className="flex items-center gap-5">
                <div className="flex flex-col items-center gap-1">
                  <img src={logoDataUri} alt="64px" className="h-16 w-16" />
                  <span className="font-mono text-[10px] text-[#7A8A9F]">64px</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <img src={logoDataUri} alt="32px" className="h-8 w-8" />
                  <span className="font-mono text-[10px] text-[#7A8A9F]">32px</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <img src={logoDataUri} alt="16px" className="h-4 w-4" />
                  <span className="font-mono text-[10px] text-[#7A8A9F]">16px</span>
                </div>
              </div>
            </div>

            {/* Automated svg_audit summary */}
            <div className="rounded-lg border border-[#253041] bg-[#0B0F14] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase text-[#ECF1F7]">
                  Audit Kualitas Logo ({logoAudit.elementCount} primitif vektor)
                </span>
                <span
                  className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    logoAudit.passed
                      ? 'bg-[#10B981]/20 text-[#6EE7B7]'
                      : 'bg-[#F43F5E]/20 text-[#FECDD3]'
                  }`}
                >
                  {logoAudit.passed ? 'SVG AUDIT PASS' : 'NEEDS FIX'}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {logoAudit.checks.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center gap-1.5 text-[11px] text-[#9AA8BC]"
                  >
                    <CheckCircle2
                      className={`h-3.5 w-3.5 shrink-0 ${
                        c.ok ? 'text-[#10B981]' : 'text-[#F43F5E]'
                      }`}
                    />
                    <span>{c.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TOOL 3: A-POSE TURNAROUND + 3D PIPELINE EXPORT (GEMINI BYOK) */}
      {toolTab === 'apose' && (
        <section className="grid grid-cols-1 gap-4 rounded-lg border border-[#253041] bg-[#121720] p-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div>
              <h2 className="text-sm font-semibold text-[#ECF1F7]">
                Konsep A-Pose Turnaround &amp; Export 3D (Gemini BYOK)
              </h2>
              <p className="mt-1 text-xs text-[#9AA8BC]">
                Hasilkan referensi karakter A-Pose berlatar putih netral atau paket prompt siap masuk TRELLIS / Hunyuan3D / VRoid Studio.
              </p>
            </div>

            <div className="flex items-center justify-between rounded-md border border-[#253041] bg-[#0F141C] px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                <KeyRound
                  className={`h-4 w-4 ${
                    hasGeminiByok ? 'text-[#10B981]' : 'text-[#F59E0B]'
                  }`}
                />
                <span className="text-[#CBD5E1]">
                  {hasGeminiByok
                    ? 'Gemini BYOK Vault Aktif'
                    : 'Gemini Key Belum Terpasang'}
                </span>
              </div>
              {onOpenVaultModal && (
                <button
                  type="button"
                  onClick={onOpenVaultModal}
                  className="font-mono text-[11px] text-[#38BDF8] hover:underline"
                >
                  Buka Vault
                </button>
              )}
            </div>

            <div>
              <label
                htmlFor="aposeRoleSelect"
                className="block font-mono text-[10px] uppercase tracking-wider text-[#9AA8BC]"
              >
                Target Agent Role
              </label>
              <select
                id="aposeRoleSelect"
                value={aposeRoleId}
                onChange={(e) => setAposeRoleId(e.target.value)}
                className="mt-1 w-full rounded border border-[#253041] bg-[#18202C] px-2.5 py-2 text-xs text-[#ECF1F7]"
              >
                {effectiveRoleOptions.map((r) => (
                  <option key={r.roleId} value={r.roleId}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-[#9AA8BC]">
                Gaya Target Model 3D
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setAposeStylePack('vrm_stylized')}
                  className={`rounded border px-2.5 py-2 text-xs ${
                    aposeStylePack === 'vrm_stylized'
                      ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                      : 'border-[#253041] bg-[#18202C] text-[#9AA8BC]'
                  }`}
                >
                  Style 1: VRoid .vrm
                </button>
                <button
                  type="button"
                  onClick={() => setAposeStylePack('glb_semireal')}
                  className={`rounded border px-2.5 py-2 text-xs ${
                    aposeStylePack === 'glb_semireal'
                      ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                      : 'border-[#253041] bg-[#18202C] text-[#9AA8BC]'
                  }`}
                >
                  Style 2: Semi-Real .glb
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="aposeCustomBrief"
                className="block font-mono text-[10px] uppercase tracking-wider text-[#9AA8BC]"
              >
                Kostum, Aksesori &amp; Material Brief
              </label>
              <textarea
                id="aposeCustomBrief"
                rows={3}
                maxLength={400}
                value={aposePrompt}
                onChange={(e) => setAposePrompt(e.target.value)}
                className="mt-1 w-full rounded border border-[#253041] bg-[#18202C] p-2.5 text-xs text-[#ECF1F7]"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={aposeBusy}
                onClick={() => void handleGenerateTurnaround('image')}
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#38BDF8] px-3 py-2 text-xs font-semibold text-[#0B0F14] hover:opacity-90 disabled:opacity-60"
              >
                {aposeBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImageIcon className="h-3.5 w-3.5" />
                )}
                <span>Generate Gambar A-Pose</span>
              </button>
              <button
                type="button"
                disabled={aposeBusy}
                onClick={() => void handleGenerateTurnaround('spec')}
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#253041] bg-[#18202C] px-3 py-2 text-xs font-medium text-[#ECF1F7] hover:border-[#38BDF8] disabled:opacity-60"
              >
                <Cpu className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span>Blueprint Spec (.md)</span>
              </button>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <div className="rounded-lg border border-[#253041] bg-[#0B0F14] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase text-[#9AA8BC]">
                  Pipeline Export Siap Pakai (TRELLIS / Hunyuan3D / VRoid Studio)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <a
                    href="https://huggingface.co/spaces/JeffreyXiang/TRELLIS"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-[#253041] bg-[#121720] px-2 py-1 font-mono text-[10px] text-[#38BDF8] hover:border-[#38BDF8]"
                  >
                    <span>TRELLIS</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href="https://huggingface.co/spaces/tencent/Hunyuan3D-2"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-[#253041] bg-[#121720] px-2 py-1 font-mono text-[10px] text-[#10B981] hover:border-[#10B981]"
                  >
                    <span>Hunyuan3D-2</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href="https://vroid.com/en/studio"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-[#253041] bg-[#121720] px-2 py-1 font-mono text-[10px] text-[#F59E0B] hover:border-[#F59E0B]"
                  >
                    <span>VRoid Studio</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              {/* Generated image preview or spec output */}
              {aposeResult?.artifact && aposeResult.mode === 'image_png' && (
                <div className="mt-3 rounded-lg border border-[#253041] bg-[#FFFFFF] p-3">
                  <img
                    src={aposeResult.artifact.inlineUrl}
                    alt="Generated A-Pose Turnaround"
                    className="mx-auto max-h-64 object-contain"
                  />
                </div>
              )}

              {aposeResult?.specMarkdown && (
                <pre className="mt-3 max-h-52 overflow-y-auto whitespace-pre-wrap rounded border border-[#253041] bg-[#121720] p-3 font-mono text-[11px] text-[#CBD5E1]">
                  {aposeResult.specMarkdown}
                </pre>
              )}

              {/* Ready-to-copy prompt pack */}
              <div className="mt-3 space-y-2">
                <div className="rounded border border-[#253041] bg-[#121720] p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold text-[#38BDF8]">
                      TRELLIS / Hunyuan3D Clean White A-Pose Prompt
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          'trellis',
                          aposeResult?.trellisPrompt ??
                            `Single full-body 3D character turnaround A-Pose (${aposeRoleId}, ${aposeStylePack}). ${aposePrompt}. Pure white #FFFFFF seamless background, soft even studio lighting.`
                        )
                      }
                      className="inline-flex items-center gap-1 font-mono text-[10px] text-[#9AA8BC] hover:text-[#ECF1F7]"
                    >
                      <Copy className="h-3 w-3" />
                      <span>{copiedKey === 'trellis' ? 'Disalin' : 'Salin'}</span>
                    </button>
                  </div>
                  <p className="mt-1 font-mono text-[11px] leading-relaxed text-[#9AA8BC]">
                    {aposeResult?.trellisPrompt ??
                      `Single full-body 3D character turnaround A-Pose (${aposeRoleId}, ${aposeStylePack}). ${aposePrompt}. Pure white #FFFFFF seamless background, soft even studio lighting.`}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TOOL 4: ARCHITECTURE & WORKFLOW DIAGRAM GENERATOR */}
      {toolTab === 'diagram' && (
        <section className="space-y-4 rounded-lg border border-[#253041] bg-[#121720] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#ECF1F7]">
                Generator Diagram Arsitektur &amp; Alur Agen (`archify` / `stack-diagram`)
              </h2>
              <p className="mt-0.5 text-xs text-[#9AA8BC]">
                Topologi interaktif ortogonal yang mencerminkan kondisi workspace aktual + ekspor SVG / Mermaid.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'workspace_live_stack', label: 'Workspace Live Stack' },
                  { id: 'ooda_multi_agent_flow', label: 'OODA No Self-Review' },
                  { id: 'dual_stage_storage_security', label: 'Prisma -> Supabase P4' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDiagTemplate(t.id)}
                  className={`rounded border px-3 py-1.5 text-xs transition-colors ${
                    diagTemplate === t.id
                      ? 'border-[#38BDF8] bg-[#38BDF8]/15 font-semibold text-[#38BDF8]'
                      : 'border-[#253041] bg-[#18202C] text-[#9AA8BC]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#253041] bg-[#0B0F14] p-3">
            <img
              src={diagramDataUri}
              alt={builtDiagram.title}
              className="mx-auto w-full max-w-4xl"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-[#253041] bg-[#0B0F14] p-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase text-[#9AA8BC]">
                  Mermaid Source
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText('mermaid', builtDiagram.mermaidSource)
                  }
                  className="inline-flex items-center gap-1 font-mono text-[10px] text-[#38BDF8] hover:underline"
                >
                  <Copy className="h-3 w-3" />
                  <span>{copiedKey === 'mermaid' ? 'Disalin' : 'Salin Mermaid'}</span>
                </button>
              </div>
              <pre className="max-h-32 overflow-y-auto font-mono text-[11px] text-[#CBD5E1]">
                {builtDiagram.mermaidSource}
              </pre>
            </div>

            <div className="flex flex-col justify-between rounded-lg border border-[#253041] bg-[#0B0F14] p-3">
              <div>
                <div className="font-mono text-[10px] uppercase text-[#9AA8BC]">
                  Ekspor Diagram Vektor
                </div>
                <p className="mt-1 text-xs text-[#CBD5E1]">
                  {builtDiagram.nodes.length} simpul layanan, {builtDiagram.edges.length} koneksi ortogonal siap masuk dokumentasi PRD.
                </p>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={savingArtifact}
                  onClick={() =>
                    void handleSaveSvgArtifact(
                      'diagram',
                      `${diagTemplate}.svg`,
                      diagramSvg
                    )
                  }
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#38BDF8] px-3 py-2 text-xs font-semibold text-[#0B0F14] hover:opacity-90 disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{authenticated ? 'Simpan SVG ke Workspace' : 'Unduh Diagram .svg'}</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* PERSISTENT FORGE ARTIFACTS VAULT */}
      <section className="rounded-lg border border-[#253041] bg-[#121720] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderArchive className="h-4 w-4 text-[#10B981]" />
            <h3 className="text-sm font-semibold text-[#ECF1F7]">
              Brankas Artefak Forge Workspace ({savedArtifacts.length})
            </h3>
          </div>
          <span className="font-mono text-[10px] text-[#7A8A9F]">
            {authenticated
              ? 'storage/private-workspace-artifacts/<workspaceId>/forge/'
              : 'Login untuk menyimpan artefak secara persisten'}
          </span>
        </div>

        {loadingArtifacts ? (
          <div className="mt-3 flex items-center gap-2 text-xs text-[#9AA8BC]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#38BDF8]" />
            <span>Memuat artefak Forge workspace...</span>
          </div>
        ) : savedArtifacts.length === 0 ? (
          <p className="mt-2.5 text-xs text-[#7A8A9F]">
            Belum ada aset tersimpan dari tab Generator Forge. Simpan sprite sheet PixelFX, logo SVG, konsep A-Pose, atau diagram di atas untuk mengarsipkannya di sini.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {savedArtifacts.map((item) => {
              const isVisual =
                item.mimeType === 'image/png' || item.mimeType === 'image/svg+xml';
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2.5 rounded-md border border-[#253041] bg-[#0B0F14] p-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {isVisual ? (
                      <img
                        src={item.inlineUrl}
                        alt={item.originalFilename}
                        className="h-10 w-10 shrink-0 rounded border border-[#253041] bg-[#121720] object-contain"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-[#253041] bg-[#121720] font-mono text-[9px] text-[#38BDF8]">
                        {item.mimeType === 'application/json' ? 'JSON' : 'MD'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate font-mono text-[11px] font-semibold text-[#ECF1F7]">
                        {item.originalFilename}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-[#7A8A9F]">
                        <span className="rounded bg-[#18202C] px-1.5 py-0.2 text-[#38BDF8]">
                          {item.generator}
                        </span>
                        <span>{Math.max(1, Math.round(item.sizeBytes / 1024))} KB</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <a
                      href={item.downloadUrl}
                      title="Unduh berkas"
                      className="rounded border border-[#253041] bg-[#121720] p-1.5 text-[#CBD5E1] hover:border-[#38BDF8] hover:text-[#38BDF8]"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      title="Hapus permanen (hapus DB + file fisik)"
                      onClick={() => void handleDeleteSavedArtifact(item.id)}
                      className="rounded border border-[#253041] bg-[#121720] p-1.5 text-[#9AA8BC] hover:border-[#F43F5E] hover:text-[#FECDD3]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
