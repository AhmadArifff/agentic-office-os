'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Cpu,
  Database,
  FileUp,
  FolderLock,
  Layers,
  Loader2,
  RefreshCw,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  UserCog,
} from 'lucide-react';
import { FULL_24_ROSTER, HERO_AGENTS, SkinPackId } from '@/data/roster';
import {
  HUB_SKILL_CATALOG,
  HubSkillDomain,
  MAX_EQUIPPED_SKILLS_PER_AGENT,
} from '@/data/hub-skills';
import type { WorkspaceRosterItem } from '@/components/command/AgentStatusRail';
import { ForgeGeneratorsWorkspace } from '@/components/ForgeGeneratorsWorkspace';

interface AssetForgePanelProps {
  activeSkinPack: SkinPackId;
  onChangeSkinPack: (pack: SkinPackId) => void;
  customAvatarLabels: Record<string, string>;
  onUploadAvatarFile: (roleId: string, file: File) => Promise<void> | void;
  onResetAvatar: (roleId: string) => Promise<void> | void;
  onUploadVrmaFile: (file: File) => void;
  customVrmaLabel: string | null;
  onJumpToOffice: () => void;
  authenticated?: boolean;
  hasGeminiByok?: boolean;
  workspaceName?: string;
  activeFloorCount?: number;
  onOpenVaultModal?: () => void;
  rosterItems?: WorkspaceRosterItem[];
  onSaveAgentLoadout?: (payload: {
    roleId: string;
    displayName: string;
    skinPack: SkinPackId;
    equippedSkills: string[];
  }) => Promise<{ ok: boolean; message: string }>;
}

const SKILL_DOMAINS: Array<'All' | HubSkillDomain> = [
  'All',
  'Orchestration',
  'Backend & Data',
  'Frontend & 3D',
  'QA & Security',
  'Creative & Media',
];

const HERO_ID_BY_ROLE: Record<string, string> = HERO_AGENTS.reduce(
  (acc, h) => {
    acc[h.roleId] = h.id;
    return acc;
  },
  {} as Record<string, string>
);

export function AssetForgePanel({
  activeSkinPack,
  onChangeSkinPack,
  customAvatarLabels,
  onUploadAvatarFile,
  onResetAvatar,
  onUploadVrmaFile,
  customVrmaLabel,
  onJumpToOffice,
  authenticated = false,
  hasGeminiByok = false,
  workspaceName = 'Mode Demo Lokal',
  activeFloorCount = 4,
  onOpenVaultModal,
  rosterItems = [],
  onSaveAgentLoadout,
}: AssetForgePanelProps) {
  const [forgeSubTab, setForgeSubTab] = useState<'customizer' | 'generators'>(
    'customizer'
  );
  const effectiveRoster = useMemo<WorkspaceRosterItem[]>(() => {
    if (rosterItems.length > 0) return rosterItems;
    return FULL_24_ROSTER.map((r) => ({
      id: r.roleId,
      roleId: r.roleId,
      tier: r.tier,
      displayName: r.defaultName,
      skinPack: activeSkinPack,
      avatarUrl:
        HERO_AGENTS.find((h) => h.roleId === r.roleId)?.defaultVrmUrl ??
        '/assets/avatars/aria.vrm',
      equippedSkills: r.skills,
      isActiveOnFloor: r.activeInPhase1,
      zone: r.zone,
      summary: r.summary,
    }));
  }, [activeSkinPack, rosterItems]);

  const [selectedRoleId, setSelectedRoleId] = useState<string>('backend-engineer');
  const [skillDomainFilter, setSkillDomainFilter] =
    useState<'All' | HubSkillDomain>('All');
  const [draftName, setDraftName] = useState<string>('Raka');
  const [draftSkinPack, setDraftSkinPack] = useState<SkinPackId>('vrm_stylized');
  const [draftSkills, setDraftSkills] = useState<string[]>([]);
  const [savingLoadout, setSavingLoadout] = useState<boolean>(false);
  const [uploadingAvatar, setUploadingAvatar] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [cleanupBusy, setCleanupBusy] = useState<boolean>(false);
  const [cleanupSummary, setCleanupSummary] = useState<string | null>(null);

  const handleRunOrphanCleanup = async (dryRun: boolean) => {
    if (!authenticated) {
      setCleanupSummary('Masuk terlebih dahulu untuk menjalankan audit Storage workspace.');
      return;
    }
    setCleanupBusy(true);
    try {
      const res = await fetch('/api/storage/cleanup', {
        method: dryRun ? 'GET' : 'POST',
        headers: dryRun ? undefined : { 'Content-Type': 'application/json' },
        body: dryRun ? undefined : JSON.stringify({ dryRun: false, includeFreshOrphans: true }),
      });
      const data = (await res.json()) as {
        error?: string;
        report?: {
          scannedFiles: number;
          retainedActiveFiles: number;
          softDeletedReclaimed: number;
          danglingReclaimed: number;
          reclaimedBytes: number;
          reclaimedPaths: string[];
        };
      };
      if (!res.ok || !data.report) {
        setCleanupSummary(data.error ?? 'Gagal menjalankan Storage Orphan Worker.');
        return;
      }
      const r = data.report;
      const totalReclaim = r.reclaimedPaths.length;
      setCleanupSummary(
        dryRun
          ? `Dry-Run: ${r.scannedFiles} file dipindai (${r.retainedActiveFiles} aktif, ${totalReclaim} yatim / ${r.reclaimedBytes} byte siap dibersihkan).`
          : `Pembersihan selesai: ${totalReclaim} file yatim (${r.reclaimedBytes} byte) dihapus; ${r.retainedActiveFiles} file aktif aman.`
      );
    } catch {
      setCleanupSummary('Gagal menghubungi endpoint /api/storage/cleanup.');
    } finally {
      setCleanupBusy(false);
    }
  };

  const selectedAgent = useMemo(
    () =>
      effectiveRoster.find((r) => r.roleId === selectedRoleId) ??
      effectiveRoster[0],
    [effectiveRoster, selectedRoleId]
  );

  useEffect(() => {
    if (!selectedAgent) return;
    setDraftName(selectedAgent.displayName);
    setDraftSkinPack(
      selectedAgent.skinPack === 'glb_semireal' ? 'glb_semireal' : 'vrm_stylized'
    );
    setDraftSkills(selectedAgent.equippedSkills ?? []);
    setFeedback(null);
  }, [
    selectedAgent?.roleId,
    selectedAgent?.displayName,
    selectedAgent?.skinPack,
    selectedAgent?.equippedSkills,
  ]);

  const visibleSkills = useMemo(
    () =>
      skillDomainFilter === 'All'
        ? HUB_SKILL_CATALOG
        : HUB_SKILL_CATALOG.filter((s) => s.domain === skillDomainFilter),
    [skillDomainFilter]
  );

  const toggleSkill = (skillId: string) => {
    setDraftSkills((prev) => {
      if (prev.includes(skillId)) {
        return prev.filter((id) => id !== skillId);
      }
      if (prev.length >= MAX_EQUIPPED_SKILLS_PER_AGENT) {
        setFeedback({
          ok: false,
          text: `Maksimal ${MAX_EQUIPPED_SKILLS_PER_AGENT} skill per agen.`,
        });
        return prev;
      }
      return [...prev, skillId];
    });
  };

  const handleSaveProfile = async () => {
    if (!selectedAgent || !onSaveAgentLoadout) return;
    setSavingLoadout(true);
    setFeedback(null);
    try {
      const res = await onSaveAgentLoadout({
        roleId: selectedAgent.roleId,
        displayName: draftName,
        skinPack: draftSkinPack,
        equippedSkills: draftSkills,
      });
      setFeedback({ ok: res.ok, text: res.message });
    } finally {
      setSavingLoadout(false);
    }
  };

  const heroId = selectedAgent ? HERO_ID_BY_ROLE[selectedAgent.roleId] : undefined;
  const activeCustomLabel =
    selectedAgent?.avatarLabel ??
    (heroId ? customAvatarLabels[heroId] : undefined) ??
    customAvatarLabels[selectedAgent?.roleId ?? ''];

  return (
    <div className="h-full overflow-y-auto bg-[#0B0F14] p-6 text-[#ECF1F7]">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header + Sub-Mode Switcher */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#253041] pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#38BDF8]">
              Asset &amp; Skin Forge // P3-02 &amp; P3-03 Studio
            </p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#ECF1F7]">
              {forgeSubTab === 'customizer'
                ? 'Kustomisasi Karakter, Skin Style 1/2 & Loadout Skill (24 Agen)'
                : 'Generator Aset: PixelFX VFX, Logo SVG, A-Pose 3D & Stack Diagram'}
            </h1>
            <p className="mt-1 text-sm text-[#9AA8BC]">
              {forgeSubTab === 'customizer'
                ? 'Edit nama, pilih kombinasi skill hub, ganti Style 1 (.vrm) ke Style 2 (.glb), atau unggah avatar kustom persisten.'
                : 'Produksi sprite VFX, logo vektor teraudit, lembar konsep A-Pose Gemini BYOK (TRELLIS/Hunyuan3D), & diagram arsitektur.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-md border border-[#253041] bg-[#121720] p-1">
              <button
                type="button"
                onClick={() => setForgeSubTab('customizer')}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  forgeSubTab === 'customizer'
                    ? 'bg-[#38BDF8] font-semibold text-[#0B0F14]'
                    : 'text-[#9AA8BC] hover:text-[#ECF1F7]'
                }`}
              >
                <UserCog className="h-3.5 w-3.5" />
                <span>Avatar &amp; Loadout</span>
              </button>
              <button
                type="button"
                onClick={() => setForgeSubTab('generators')}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  forgeSubTab === 'generators'
                    ? 'bg-[#38BDF8] font-semibold text-[#0B0F14]'
                    : 'text-[#9AA8BC] hover:text-[#ECF1F7]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Asset Generators</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onJumpToOffice}
              className="rounded-md border border-[#38BDF8]/50 bg-[#18202C] px-4 py-2 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8] hover:text-[#0B0F14]"
            >
              Lihat Hasil di Office 3D
            </button>
          </div>
        </div>

        {forgeSubTab === 'generators' ? (
          <ForgeGeneratorsWorkspace
            authenticated={authenticated}
            hasGeminiByok={hasGeminiByok}
            workspaceName={workspaceName}
            activeFloorCount={activeFloorCount}
            activeSkinPack={activeSkinPack}
            rosterItems={effectiveRoster}
            onOpenVaultModal={onOpenVaultModal}
          />
        ) : (
          <>

        {/* Global Workspace Skin Pack Switcher */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => onChangeSkinPack('vrm_stylized')}
            className={`rounded-lg border p-4 text-left transition-colors ${
              activeSkinPack === 'vrm_stylized'
                ? 'border-[#38BDF8] bg-[#18202C]'
                : 'border-[#253041] bg-[#121720] hover:border-[#3B4B64]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#ECF1F7]">
                Style 1: Stylized Modern / Anime Halus (.vrm)
              </span>
              {activeSkinPack === 'vrm_stylized' && (
                <span className="inline-flex items-center gap-1 rounded bg-[#38BDF8]/20 px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                  <CheckCircle2 className="h-3 w-3" />
                  ACTIVE
                </span>
              )}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#9AA8BC]">
              Pipeline gratis: VRoid Studio (Windows) + @pixiv/three-vrm + klip MoCap Mixamo/VRMA.
              Fisika rambut (spring bones), kedipan mata, dan ekspresi wajah aktif otomatis.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onChangeSkinPack('glb_semireal')}
            className={`rounded-lg border p-4 text-left transition-colors ${
              activeSkinPack === 'glb_semireal'
                ? 'border-[#38BDF8] bg-[#18202C]'
                : 'border-[#253041] bg-[#121720] hover:border-[#3B4B64]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#ECF1F7]">
                Style 2: Semi-Realistis The Sims / Cyberpunk (.glb)
              </span>
              {activeSkinPack === 'glb_semireal' && (
                <span className="inline-flex items-center gap-1 rounded bg-[#38BDF8]/20 px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                  <CheckCircle2 className="h-3 w-3" />
                  ACTIVE
                </span>
              )}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#9AA8BC]">
              Pipeline gratis: Blender + MPFB2 (CC0) atau Gemini Pro (A-Pose) -&gt; TRELLIS /
              Hunyuan3D -&gt; Mixamo / AccuRIG -&gt; Draco GLB. Unggah .glb di panel editor bawah.
            </p>
          </button>
        </section>

        {/* P3-02 Modular Avatar & Loadout Customizer Split Panel */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: 24 Roster Selector List */}
          <div className="flex flex-col rounded-lg border border-[#253041] bg-[#121720] lg:col-span-4">
            <div className="flex items-center justify-between border-b border-[#253041] px-4 py-3">
              <div className="flex items-center gap-2">
                <UserCog className="h-4 w-4 text-[#38BDF8]" />
                <h2 className="text-sm font-semibold text-[#ECF1F7]">
                  Pilih Agen (24 Peran)
                </h2>
              </div>
              <span className="font-mono text-[10px] text-[#9AA8BC]">
                {effectiveRoster.filter((r) => r.isActiveOnFloor).length} Aktif 3D
              </span>
            </div>

            <div className="max-h-[460px] flex-1 space-y-1 overflow-y-auto p-2.5">
              {effectiveRoster.map((item) => {
                const isSelected = item.roleId === selectedAgent?.roleId;
                const isHero = Boolean(HERO_ID_BY_ROLE[item.roleId]);
                return (
                  <button
                    key={item.roleId}
                    type="button"
                    onClick={() => setSelectedRoleId(item.roleId)}
                    className={`flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition-colors ${
                      isSelected
                        ? 'border-[#38BDF8] bg-[#18202C]'
                        : 'border-[#253041]/60 bg-[#0F141C] hover:border-[#3B4B64]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-semibold text-[#ECF1F7]">
                          {item.displayName}
                        </span>
                        {isHero && (
                          <span className="rounded bg-[#38BDF8]/15 px-1.5 py-0.5 font-mono text-[9px] text-[#38BDF8]">
                            HERO 3D
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-[#7A8A9F]">
                        {item.roleId} | {(item.equippedSkills ?? []).length} skill
                      </p>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-[9px] uppercase ${
                        item.isActiveOnFloor ? 'text-[#10B981]' : 'text-[#7A8A9F]'
                      }`}
                    >
                      {item.isActiveOnFloor ? 'ON' : 'STBY'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Selected Agent Profile, Custom Avatar Upload & Skill Loadout */}
          {selectedAgent && (
            <div className="space-y-4 rounded-lg border border-[#253041] bg-[#121720] p-4 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#253041] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-[#ECF1F7]">
                      {selectedAgent.displayName}
                    </h2>
                    <span className="rounded border border-[#253041] bg-[#18202C] px-2 py-0.5 font-mono text-[10px] uppercase text-[#9AA8BC]">
                      {selectedAgent.tier}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#9AA8BC]">
                    role_id: <code className="text-[#CBD5E1]">{selectedAgent.roleId}</code> |{' '}
                    {selectedAgent.summary}
                  </p>
                </div>

                {authenticated ? (
                  <button
                    type="button"
                    disabled={savingLoadout}
                    onClick={() => void handleSaveProfile()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#38BDF8] px-3.5 py-2 text-xs font-semibold text-[#0B0F14] transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {savingLoadout ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>Simpan Profil &amp; Skill</span>
                  </button>
                ) : (
                  <span className="rounded border border-[#253041] bg-[#18202C] px-2.5 py-1.5 font-mono text-[10px] text-[#F59E0B]">
                    Mode Demo: Login lokal untuk simpan permanen ke Prisma
                  </span>
                )}
              </div>

              {feedback && (
                <div
                  role="status"
                  className={`rounded-md border px-3 py-2 text-xs ${
                    feedback.ok
                      ? 'border-[#10B981]/50 bg-[#0D211B] text-[#6EE7B7]'
                      : 'border-[#F43F5E]/60 bg-[#1F1218] text-[#FECDD3]'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              {/* Display Name + Per-Agent Skin Mode + Avatar Upload */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="agentDisplayName"
                    className="block text-xs font-medium text-[#CBD5E1]"
                  >
                    Nama Tampilan Agen
                  </label>
                  <input
                    id="agentDisplayName"
                    type="text"
                    minLength={2}
                    maxLength={40}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-[#253041] bg-[#18202C] px-3 py-2 text-sm text-[#ECF1F7] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#CBD5E1]">
                    Paket Skin Agen Ini
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDraftSkinPack('vrm_stylized')}
                      className={`rounded-md border px-2.5 py-2 font-mono text-[11px] transition-colors ${
                        draftSkinPack === 'vrm_stylized'
                          ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                          : 'border-[#253041] bg-[#18202C] text-[#9AA8BC]'
                      }`}
                    >
                      Style 1 (.vrm)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftSkinPack('glb_semireal')}
                      className={`rounded-md border px-2.5 py-2 font-mono text-[11px] transition-colors ${
                        draftSkinPack === 'glb_semireal'
                          ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                          : 'border-[#253041] bg-[#18202C] text-[#9AA8BC]'
                      }`}
                    >
                      Style 2 (.glb)
                    </button>
                  </div>
                </div>
              </div>

              {/* Avatar File Upload & Reset */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#253041] bg-[#0F141C] p-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#ECF1F7]">
                    Model 3D Terpasang ({selectedAgent.displayName})
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-[#9AA8BC]">
                    {activeCustomLabel
                      ? `Kustom: ${activeCustomLabel}`
                      : `Default: ${selectedAgent.avatarUrl ?? '/assets/avatars/aria.vrm'}`}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#253041] bg-[#18202C] px-3 py-1.5 text-xs font-medium text-[#ECF1F7] hover:border-[#38BDF8]">
                    {uploadingAvatar ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#38BDF8]" />
                    ) : (
                      <FileUp className="h-3.5 w-3.5 text-[#38BDF8]" />
                    )}
                    <span>{uploadingAvatar ? 'Mengunggah...' : 'Unggah .vrm / .glb'}</span>
                    <input
                      type="file"
                      accept=".vrm,.glb"
                      disabled={uploadingAvatar}
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setUploadingAvatar(true);
                        try {
                          await onUploadAvatarFile(selectedAgent.roleId, file);
                          setFeedback({
                            ok: true,
                            text: authenticated
                              ? `Avatar ${file.name} tersimpan persisten & aktif di Kantor 3D.`
                              : `Preview avatar ${file.name} aktif di sesi browser.`,
                          });
                        } catch (err) {
                          setFeedback({
                            ok: false,
                            text:
                              err instanceof Error
                                ? err.message
                                : 'Gagal mengunggah avatar.',
                          });
                        } finally {
                          setUploadingAvatar(false);
                        }
                      }}
                    />
                  </label>

                  {activeCustomLabel && (
                    <button
                      type="button"
                      title="Kembalikan ke sampel default & bersihkan file lama"
                      onClick={() => void onResetAvatar(selectedAgent.roleId)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#253041] bg-[#18202C] px-2.5 py-1.5 text-xs text-[#9AA8BC] hover:border-[#F43F5E] hover:text-[#FECDD3]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Hub Skill Loadout Selector */}
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#9AA8BC]">
                    <Cpu className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>
                      Loadout Skill Terpasang ({draftSkills.length}/
                      {MAX_EQUIPPED_SKILLS_PER_AGENT})
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {SKILL_DOMAINS.map((dom) => (
                      <button
                        key={dom}
                        type="button"
                        onClick={() => setSkillDomainFilter(dom)}
                        className={`rounded px-2 py-0.5 font-mono text-[10px] transition-colors ${
                          skillDomainFilter === dom
                            ? 'bg-[#38BDF8] font-semibold text-[#0B0F14]'
                            : 'bg-[#18202C] text-[#9AA8BC] hover:text-[#ECF1F7]'
                        }`}
                      >
                        {dom}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid max-h-52 grid-cols-1 gap-1.5 overflow-y-auto rounded-md border border-[#253041] bg-[#0B0F14] p-2.5 sm:grid-cols-2">
                  {visibleSkills.map((skill) => {
                    const equipped = draftSkills.includes(skill.id);
                    return (
                      <button
                        key={skill.id}
                        type="button"
                        onClick={() => toggleSkill(skill.id)}
                        className={`flex items-start justify-between gap-2 rounded border px-2.5 py-2 text-left transition-colors ${
                          equipped
                            ? 'border-[#10B981]/70 bg-[#10B981]/10 text-[#ECF1F7]'
                            : 'border-[#253041]/70 bg-[#121720] text-[#9AA8BC] hover:border-[#3B4B64]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate font-mono text-[11px] font-semibold text-[#ECF1F7]">
                            {skill.id}
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[10px] text-[#9AA8BC]">
                            {skill.desc}
                          </p>
                        </div>
                        {equipped && (
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Quick 4 Hero Slots + Custom .vrma Motion Loader */}
        <section className="rounded-lg border border-[#253041] bg-[#121720] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#38BDF8]" />
              <h2 className="text-sm font-semibold text-[#ECF1F7]">
                Klip Animasi MoCap Bersama (.vrma)
              </h2>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#253041] bg-[#18202C] px-3 py-1.5 text-xs font-medium text-[#ECF1F7] hover:border-[#38BDF8]">
              <Sliders className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>
                {customVrmaLabel
                  ? `VRMA Aktif: ${customVrmaLabel}`
                  : 'Muat Klip Animasi .vrma Kustom'}
              </span>
              <input
                type="file"
                accept=".vrma"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadVrmaFile(file);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </section>

        {/* Supabase Storage & Schema Readiness Summary */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-[#253041] bg-[#121720] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#ECF1F7]">
              <FolderLock className="h-4 w-4 text-[#10B981]" />
              <span>Supabase Storage Buckets (Siap Migrasi)</span>
            </div>
            <ul className="mt-3 space-y-2 text-xs text-[#9AA8BC]">
              <li className="flex items-center justify-between rounded bg-[#0F141C] px-2.5 py-1.5 font-mono">
                <span className="text-[#ECF1F7]">public-avatar-packs</span>
                <span>Public | 30 MB | .vrm/.glb/.webp</span>
              </li>
              <li className="flex items-center justify-between rounded bg-[#0F141C] px-2.5 py-1.5 font-mono">
                <span className="text-[#ECF1F7]">public-office-props</span>
                <span>Public | 15 MB | Draco .glb</span>
              </li>
              <li className="flex items-center justify-between rounded bg-[#0F141C] px-2.5 py-1.5 font-mono">
                <span className="text-[#10B981]">private-workspace-artifacts</span>
                <span>Private RLS | 50 MB | Signed URL</span>
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-[#253041] bg-[#121720] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#ECF1F7]">
              <Database className="h-4 w-4 text-[#38BDF8]" />
              <span>Standar Keamanan DB &amp; Auth Terpasang</span>
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-[#9AA8BC]">
              <li>
                Migrasi SQL: <code className="text-[#ECF1F7]">supabase/migrations/0001_initial_agentic_office.sql</code>
              </li>
              <li>
                Server Auth: <code className="text-[#ECF1F7]">auth.getClaims()</code> Asymmetric JWT (bukan <code className="text-[#F43F5E]">getSession()</code>)
              </li>
              <li>
                Constraint DB: <code className="text-[#ECF1F7]">builder_role &lt;&gt; reviewer_role</code> &amp; <code className="text-[#ECF1F7]">rework_iteration_count &lt;= 3</code>
              </li>
              <li>
                Storage Upsert RLS: lengkap <code className="text-[#ECF1F7]">SELECT + INSERT + UPDATE (USING &amp; WITH CHECK)</code>
              </li>
            </ul>
          </div>
        </section>

        {/* P3-04 Storage Orphan Cleanup Worker */}
        <section className="rounded-lg border border-[#253041] bg-[#121720] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-[#ECF1F7]">
                <Trash2 className="h-4 w-4 text-[#F59E0B]" />
                <span>P3-04 Storage Orphan Cleanup Worker</span>
              </div>
              <p className="mt-0.5 text-xs text-[#9AA8BC]">
                Memindai &amp; membersihkan file yatim/soft-delete di disk lokal workspace (cutover via antrean{' '}
                <code className="text-[#ECF1F7]">storage_cleanup_jobs</code> + Edge{' '}
                <code className="text-[#ECF1F7]">storage.remove()</code> di P4-00).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={cleanupBusy}
                onClick={() => void handleRunOrphanCleanup(true)}
                className="rounded-md border border-[#253041] bg-[#18202C] px-3 py-1.5 text-xs font-medium text-[#ECF1F7] hover:border-[#38BDF8] disabled:opacity-60"
              >
                {cleanupBusy ? 'Memindai...' : 'Audit Dry-Run'}
              </button>
              <button
                type="button"
                disabled={cleanupBusy}
                onClick={() => void handleRunOrphanCleanup(false)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#F59E0B]/60 bg-[#231C12] px-3 py-1.5 text-xs font-semibold text-[#FDE68A] hover:bg-[#342817] disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Bersihkan Yatim</span>
              </button>
            </div>
          </div>

          {cleanupSummary && (
            <p className="mt-2.5 rounded border border-[#253041] bg-[#0B0F14] px-3 py-2 font-mono text-[11px] text-[#CBD5E1]">
              {cleanupSummary}
            </p>
          )}
        </section>
          </>
        )}
      </div>
    </div>
  );
}
