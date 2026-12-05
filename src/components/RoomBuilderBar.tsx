'use client';

import React from 'react';
import {
  Grid3X3,
  Loader2,
  RotateCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  MAX_CUSTOM_PROPS,
  OFFICE_PROP_CATALOG,
  OfficePropType,
  PlacedOfficeProp,
} from '@/data/office-props';

interface RoomBuilderBarProps {
  selectedPropType: OfficePropType;
  onSelectPropType: (type: OfficePropType) => void;
  placedProps: PlacedOfficeProp[];
  selectedPropId: string | null;
  onRotateSelected: () => void;
  onDeleteSelected: () => void;
  onClearAll: () => void;
  onSaveLayout: () => void;
  onClose: () => void;
  saving: boolean;
  dirty: boolean;
  layoutVersion: number;
  authenticated: boolean;
  saveStatus: string | null;
}

export function RoomBuilderBar({
  selectedPropType,
  onSelectPropType,
  placedProps,
  selectedPropId,
  onRotateSelected,
  onDeleteSelected,
  onClearAll,
  onSaveLayout,
  onClose,
  saving,
  dirty,
  layoutVersion,
  authenticated,
  saveStatus,
}: RoomBuilderBarProps) {
  const propCount = placedProps.length;

  return (
    <div
      role="region"
      aria-label="Interactive 3D Office Room Builder Toolbar"
      className="flex flex-wrap items-center justify-between gap-2 border-t border-[#38BDF8]/40 bg-[#121720] px-3 py-2 text-xs text-[#ECF1F7]"
    >
      {/* Left: Prop Palette Selector */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded bg-[#18202C] px-2 py-1 font-mono text-[10px] font-semibold uppercase text-[#38BDF8] tabular-nums">
          <Grid3X3 className="h-3 w-3" />
          <span>
            Builder ({propCount}/{MAX_CUSTOM_PROPS})
          </span>
        </span>

        {OFFICE_PROP_CATALOG.map((item) => {
          const active = item.type === selectedPropType;
          return (
            <button
              key={item.type}
              type="button"
              title={`${item.label}: ${item.desc}`}
              onClick={() => onSelectPropType(item.type)}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                active
                  ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#ECF1F7]'
                  : 'border-[#253041] bg-[#18202C] text-[#9AA8BC] hover:border-[#3B4B64] hover:text-[#ECF1F7]'
              }`}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: item.accentHex }}
              />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Right: Selection Actions + Save Optimistic Lock */}
      <div className="flex flex-wrap items-center gap-1.5">
        {selectedPropId ? (
          <>
            <button
              type="button"
              onClick={onRotateSelected}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#253041] bg-[#18202C] px-2.5 py-1 text-[11px] font-medium text-[#ECF1F7] hover:border-[#38BDF8]"
            >
              <RotateCw className="h-3 w-3 text-[#38BDF8]" />
              <span>Putar 90°</span>
            </button>
            <button
              type="button"
              onClick={onDeleteSelected}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#F43F5E]/60 bg-[#1F1218] px-2.5 py-1 text-[11px] font-medium text-[#FECDD3] hover:border-[#FB7185]"
            >
              <Trash2 className="h-3 w-3" />
              <span>Hapus</span>
            </button>
          </>
        ) : (
          <span className="hidden font-mono text-[10px] text-[#7A8A9F] 2xl:inline">
            Klik lantai 3D untuk pasang (snap 0.5m) | Klik prop untuk pilih
          </span>
        )}

        {propCount > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="whitespace-nowrap rounded-md border border-[#253041] bg-[#18202C] px-2 py-1 text-[11px] text-[#9AA8BC] hover:border-[#F43F5E] hover:text-[#FECDD3]"
          >
            Bersihkan
          </button>
        )}

        <button
          type="button"
          disabled={saving || !dirty || !authenticated}
          onClick={onSaveLayout}
          title={
            authenticated
              ? `Simpan layout ke Prisma office_layouts (v${layoutVersion})`
              : 'Login lokal untuk menyimpan layout permanen ke database'
          }
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#38BDF8] px-2.5 py-1 text-[11px] font-semibold text-[#0B0F14] transition-opacity hover:opacity-90 disabled:opacity-45"
        >
          {saving ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Save className="h-3 w-3" />
          )}
          <span>
            {authenticated ? `Simpan v${layoutVersion}` : 'Login u/ Simpan'}
          </span>
        </button>

        {saveStatus && (
          <span className="font-mono text-[10px] text-[#10B981]">
            {saveStatus}
          </span>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Keluar dari Room Builder"
          className="rounded-md border border-[#253041] bg-[#18202C] p-1 text-[#9AA8BC] hover:border-[#38BDF8] hover:text-[#ECF1F7]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
