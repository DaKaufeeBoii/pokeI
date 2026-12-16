'use client';

import { useEffect, useState } from 'react';
import {
  Copy,
  Check,
  Trash2,
  ShieldAlert,
  ShieldCheck,
  X,
  Plus,
  Share2,
  Upload,
  SlidersHorizontal,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { useTeamStore } from '@/store/useTeamStore';
import { analyzeTeamDefense } from '@/lib/type-chart';
import {
  computeTeamSummary,
  decodeTeamHash,
  encodeTeamHash,
  inferPokemonRole,
  parseShowdownImport,
  TYPE_ABBR,
  TYPE_HEX,
} from '@/lib/team-analysis';
import { POKEMON_TYPES, PokemonData, PokemonType } from '@/lib/types';
import { TypeBadge } from '@/components/pokedex/TypeBadge';
import { ClickSpark, SpotlightCard } from '@/components/ui/TactileEffects';

type DiagnosticsTab = 'coverage' | 'synergy';

function formatLabel(slug: string): string {
  return slug.replace(/-/g, ' ');
}

function getTickClass(mult: number | null): string {
  if (mult === null) return 'bg-zinc-800/70';
  if (mult >= 4) return 'bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.8)]';
  if (mult >= 2) return 'bg-rose-400';
  if (mult === 0) return 'bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.65)]';
  if (mult < 1) return 'bg-emerald-400';
  return 'bg-zinc-600/80';
}

export function TeamBuilderPanel() {
  const {
    slots,
    format,
    setFormat,
    addPokemon,
    removePokemon,
    updateSlot,
    clearTeam,
    exportShowdown,
    openQuickSearch,
    queueChatPrompt,
  } = useTeamStore();

  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const [tab, setTab] = useState<DiagnosticsTab>('coverage');
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [inspectedType, setInspectedType] = useState<PokemonType | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');

  const activeCount = slots.filter((s) => s.pokemon !== null).length;
  const coverage = analyzeTeamDefense(slots);
  const summary = computeTeamSummary(slots);

  // Hydrate from #team=... URL hash on first mount if team is currently empty
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const names = decodeTeamHash(window.location.hash);
    if (names.length === 0) return;
    const currentlyEmpty = useTeamStore.getState().slots.every((s) => s.pokemon === null);
    if (!currentlyEmpty) return;

    let cancelled = false;
    (async () => {
      for (let i = 0; i < names.length; i++) {
        try {
          const res = await fetch(`/api/pokemon?q=${encodeURIComponent(names[i])}`);
          if (!res.ok) continue;
          const data = (await res.json()) as { pokemon?: PokemonData };
          if (!cancelled && data.pokemon) {
            addPokemon(data.pokemon, i);
          }
        } catch {
          // Ignore individual lookup failure on URL restore
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [addPokemon]);

  // Keep #team=... URL hash synced with current party
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const nextHash = encodeTeamHash(slots);
    const currentHash = window.location.hash;
    if (nextHash && currentHash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    } else if (!nextHash && currentHash.includes('team=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, [slots]);

  const handleCopyShowdown = async () => {
    const text = exportShowdown();
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleShareUrl = async () => {
    if (typeof window === 'undefined' || activeCount === 0) return;
    await navigator.clipboard.writeText(window.location.href);
    setShared(true);
    setTimeout(() => setShared(false), 1800);
  };

  const handleImportShowdown = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError('');
    const entries = parseShowdownImport(importText);
    if (entries.length === 0) {
      setImportError('Paste at least one Pokémon block (e.g. "Garchomp @ Rocky Helmet").');
      return;
    }

    setImporting(true);
    try {
      const results = await Promise.all(
        entries.map(async (entry) => {
          const res = await fetch(`/api/pokemon?q=${encodeURIComponent(entry.name)}`);
          if (!res.ok) return { entry, pokemon: null };
          const data = (await res.json()) as { pokemon?: PokemonData };
          return { entry, pokemon: data.pokemon ?? null };
        })
      );

      const valid = results.filter((r) => r.pokemon !== null);
      if (valid.length === 0) {
        setImportError('Could not match any Pokémon names from the paste.');
        return;
      }

      clearTeam();
      valid.forEach(({ entry, pokemon }, idx) => {
        if (!pokemon) return;
        addPokemon(pokemon, idx, {
          ability: entry.ability || undefined,
          item: entry.item || undefined,
          teraType: entry.teraType || undefined,
          moves: entry.moves.length > 0 ? entry.moves : undefined,
        });
      });
      setShowImport(false);
      setImportText('');
    } catch {
      setImportError('Failed to import team. Please check your network connection.');
    } finally {
      setImporting(false);
    }
  };

  const inspectedRow = inspectedType ? coverage.find((c) => c.type === inspectedType) : null;
  const editingSlotData = editingSlot !== null ? slots[editingSlot] : null;

  return (
    <aside className="flex h-full flex-col border-l border-zinc-800/90 bg-zinc-950/95 text-zinc-100">
      {/* Header + Team Score Pill */}
      <div className="border-b border-zinc-800/90 px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                :PARTY [{activeCount}/6]
              </span>
              {activeCount > 0 && (
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    summary.score >= 80
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : summary.score >= 60
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                        : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {summary.score}/100 · {summary.grade}
                </span>
              )}
            </div>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="mt-0.5 bg-transparent text-[11px] font-medium text-zinc-400 focus:outline-none"
            >
              <option value="Scarlet / Violet (Gen 9)" className="bg-zinc-900">
                Scarlet / Violet (Gen 9)
              </option>
              <option value="VGC 2026" className="bg-zinc-900">
                VGC 2026
              </option>
              <option value="National Dex" className="bg-zinc-900">
                National Dex
              </option>
            </select>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowImport((v) => !v)}
              title="Import Showdown Paste"
              className={`rounded-lg border px-2 py-1.5 font-mono text-[11px] transition-colors ${
                showImport
                  ? 'border-red-500/40 bg-red-500/15 text-red-300'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleCopyShowdown}
              disabled={activeCount === 0}
              title="Copy Showdown Export"
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 font-mono text-[11px] text-zinc-300 transition-colors hover:bg-zinc-800 disabled:opacity-40"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Export'}</span>
            </button>
            <button
              type="button"
              onClick={handleShareUrl}
              disabled={activeCount === 0}
              title="Copy Shareable Team URL"
              className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-300 transition-colors hover:bg-zinc-800 disabled:opacity-40"
            >
              {shared ? <Check className="h-3.5 w-3.5 text-cyan-400" /> : <Share2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingSlot(null);
                clearTeam();
              }}
              disabled={activeCount === 0}
              title="Clear Team"
              className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 transition-colors hover:text-rose-400 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Showdown Import Drawer */}
      {showImport && (
        <form
          onSubmit={handleImportShowdown}
          className="border-b border-zinc-800 bg-zinc-900/70 p-3 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
              :Import_Showdown_Paste
            </span>
            <button
              type="button"
              onClick={() => setShowImport(false)}
              className="text-zinc-500 hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <textarea
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            rows={4}
            placeholder={'Garchomp @ Rocky Helmet\nAbility: Rough Skin\n- Earthquake\n- Dragon Claw'}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 font-mono text-[11px] text-zinc-200 placeholder:text-zinc-600 focus:border-red-500/50 focus:outline-none"
          />
          {importError && <p className="text-[11px] text-rose-400">{importError}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={importing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1 font-mono text-[11px] font-semibold text-white hover:bg-red-500 disabled:opacity-50"
            >
              {importing ? 'Importing...' : 'Load Team'}
            </button>
          </div>
        </form>
      )}

      {/* 6-Slot Spotlight Dock */}
      <div className="grid grid-cols-2 gap-2 p-3">
        {slots.map((slot) => {
          const p = slot.pokemon;
          if (!p) {
            return (
              <button
                key={slot.slotIndex}
                type="button"
                onClick={() => openQuickSearch(slot.slotIndex)}
                className="group relative flex h-[62px] items-center justify-center gap-1.5 overflow-hidden rounded-xl border border-dashed border-zinc-800/80 bg-zinc-950/60 px-2 text-zinc-500 transition-all hover:border-zinc-700 hover:bg-zinc-900/60 hover:text-zinc-300"
              >
                {/* Faint Pokéball Watermark */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-2 -bottom-2 h-11 w-11 rounded-full border-2 border-zinc-800/60 opacity-40"
                />
                <Plus className="h-3.5 w-3.5 transition-transform group-hover:scale-110" />
                <span className="font-mono text-[11px]">Slot {slot.slotIndex + 1}</span>
              </button>
            );
          }

          const primaryHex = TYPE_HEX[p.types[0] || 'normal'];
          const isEditing = editingSlot === slot.slotIndex;
          const role = inferPokemonRole(p);

          return (
            <SpotlightCard
              key={slot.slotIndex}
              accentColor={primaryHex}
              onClick={() => setEditingSlot(isEditing ? null : slot.slotIndex)}
              className={`cursor-pointer rounded-xl border bg-zinc-900/80 p-2 transition-all ${
                isEditing
                  ? 'border-zinc-500 ring-1 ring-white/15'
                  : 'border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center gap-2">
                <img
                  src={p.sprites.officialArtwork}
                  alt={p.name}
                  className="h-10 w-10 shrink-0 object-contain drop-shadow"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <p className="truncate text-xs font-semibold capitalize text-zinc-100">
                      {formatLabel(p.name)}
                    </p>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1">
                    {p.types.map((t) => (
                      <TypeBadge key={t} type={t} size="sm" />
                    ))}
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[9px] text-zinc-400">
                    {role}
                  </p>
                </div>

                <div
                  className="flex flex-col items-end gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isEditing) setEditingSlot(null);
                      removePokemon(slot.slotIndex);
                    }}
                    title="Remove from slot"
                    className="rounded p-0.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-300"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingSlot(isEditing ? null : slot.slotIndex)}
                    title="Configure ability, item & moves"
                    className={`rounded p-0.5 transition-colors ${
                      isEditing ? 'text-red-400' : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </SpotlightCard>
          );
        })}
      </div>

      {/* Expandable Slot Garage Editor */}
      {editingSlotData?.pokemon && (
        <div className="mx-3 mb-2 rounded-xl border border-zinc-700/80 bg-zinc-900/90 p-2.5 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
              :Garage_Slot_{editingSlotData.slotIndex + 1} ·{' '}
              <span className="capitalize text-zinc-200">
                {formatLabel(editingSlotData.pokemon.name)}
              </span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => openQuickSearch(editingSlotData.slotIndex)}
                className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300 hover:bg-zinc-800"
              >
                <RefreshCw className="h-2.5 w-2.5" />
                Swap
              </button>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="text-zinc-500 hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="font-mono text-[9px] uppercase text-zinc-500">Ability</span>
              <select
                value={editingSlotData.ability}
                onChange={(e) =>
                  updateSlot(editingSlotData.slotIndex, { ability: e.target.value })
                }
                className="mt-0.5 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] capitalize text-zinc-200 focus:outline-none"
              >
                {editingSlotData.pokemon.abilities.map((a) => (
                  <option key={a.name} value={a.name}>
                    {formatLabel(a.name)}
                    {a.isHidden ? ' (HA)' : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="font-mono text-[9px] uppercase text-zinc-500">Tera Type</span>
              <select
                value={editingSlotData.teraType}
                onChange={(e) =>
                  updateSlot(editingSlotData.slotIndex, {
                    teraType: e.target.value as PokemonType,
                  })
                }
                className="mt-0.5 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] capitalize text-zinc-200 focus:outline-none"
              >
                {POKEMON_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="font-mono text-[9px] uppercase text-zinc-500">Held Item</span>
            <input
              type="text"
              value={editingSlotData.item}
              onChange={(e) => updateSlot(editingSlotData.slotIndex, { item: e.target.value })}
              placeholder="e.g. Choice Scarf, Leftovers"
              className="mt-0.5 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-200 placeholder:text-zinc-600 focus:outline-none"
            />
          </label>

          {editingSlotData.pokemon.moves.length > 0 && (
            <div>
              <span className="font-mono text-[9px] uppercase text-zinc-500">Moveset (4)</span>
              <div className="mt-0.5 grid grid-cols-2 gap-1.5">
                {[0, 1, 2, 3].map((mIdx) => (
                  <select
                    key={mIdx}
                    value={editingSlotData.moves[mIdx] || ''}
                    onChange={(e) => {
                      const next = [...editingSlotData.moves];
                      next[mIdx] = e.target.value;
                      updateSlot(editingSlotData.slotIndex, { moves: next });
                    }}
                    className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-1.5 py-1 text-[10px] capitalize text-zinc-200 focus:outline-none"
                  >
                    <option value="">— Move {mIdx + 1} —</option>
                    {editingSlotData.pokemon!.moves.map((m) => (
                      <option key={`${m.name}-${m.learnMethod}`} value={m.name}>
                        {formatLabel(m.name)}
                      </option>
                    ))}
                  </select>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Diagnostics Tab Switcher */}
      <div className="flex items-center justify-between border-y border-zinc-800/90 px-3 py-1.5">
        <div className="flex items-center gap-1 rounded-lg bg-zinc-900 p-0.5">
          <button
            type="button"
            onClick={() => setTab('coverage')}
            className={`rounded-md px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider transition-colors ${
              tab === 'coverage'
                ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            9×2 Coverage
          </button>
          <button
            type="button"
            onClick={() => setTab('synergy')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider transition-colors ${
              tab === 'synergy'
                ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Coach &amp; Threats
            {summary.threats.length > 0 && (
              <span className="rounded-full bg-rose-500/20 px-1.5 text-[9px] text-rose-300">
                {summary.threats.length}
              </span>
            )}
          </button>
        </div>

        {activeCount > 0 && (
          summary.threats.some((t) => t.severity === 'critical') ? (
            <span className="inline-flex items-center gap-1 text-[10px] text-amber-400">
              <ShieldAlert className="h-3.5 w-3.5" />
              Alerts
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Solid
            </span>
          )
        )}
      </div>

      {/* Diagnostics Body */}
      <div className="flex-1 overflow-y-auto p-3">
        {activeCount === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800/80 bg-zinc-900/20 px-4 py-8 text-center">
            <p className="text-xs text-zinc-400">
              Add Pokémon via PokéI chat or press{' '}
              <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                ⌘K
              </kbd>{' '}
              to quick-add and inspect live type synergy.
            </p>
            <button
              type="button"
              onClick={() => openQuickSearch(null)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 font-mono text-[11px] text-zinc-200 hover:bg-zinc-800"
            >
              <Plus className="h-3.5 w-3.5 text-red-400" />
              Quick Add Pokémon
            </button>
          </div>
        ) : tab === 'coverage' ? (
          <div className="space-y-2.5">
            {/* richi3f-inspired compact 18-type 6-tick matrix */}
            <div className="grid grid-cols-3 gap-1.5">
              {coverage.map((row) => {
                const unresistedDanger =
                  row.weakCount >= 2 && row.resistCount === 0 && row.immuneCount === 0;
                const isSelected = inspectedType === row.type;

                return (
                  <button
                    key={row.type}
                    type="button"
                    onClick={() =>
                      setInspectedType((cur) => (cur === row.type ? null : row.type))
                    }
                    className={`flex items-center justify-between rounded-lg border px-2 py-1.5 text-left transition-all ${
                      isSelected
                        ? 'border-zinc-500 bg-zinc-800/90'
                        : unresistedDanger
                          ? 'border-rose-500/45 bg-rose-500/10 hover:border-rose-400/70'
                          : 'border-zinc-800/90 bg-zinc-900/50 hover:border-zinc-700'
                    }`}
                  >
                    <span
                      className="font-mono text-[10px] font-bold tracking-wider"
                      style={{ color: TYPE_HEX[row.type] }}
                    >
                      {TYPE_ABBR[row.type]}
                    </span>

                    {/* 6 vertical member tally ticks */}
                    <div className="flex items-center gap-[2.5px]">
                      {row.multipliers.map((mult, idx) => (
                        <span
                          key={idx}
                          className={`h-3 w-[3px] rounded-full ${getTickClass(mult)}`}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 font-mono text-[9px] text-zinc-500">
              <span>Click any type to inspect slots</span>
              <span className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1">
                  <i className="inline-block h-2 w-1 rounded-full bg-rose-400" /> Weak
                </span>
                <span className="inline-flex items-center gap-1">
                  <i className="inline-block h-2 w-1 rounded-full bg-emerald-400" /> Resist
                </span>
                <span className="inline-flex items-center gap-1">
                  <i className="inline-block h-2 w-1 rounded-full bg-cyan-400" /> Immune
                </span>
              </span>
            </div>

            {/* Interactive Selected-Type Breakdown Strip */}
            {inspectedRow && (
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-2.5 text-[11px]">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                    vs {inspectedRow.type} Attacks
                  </span>
                  <span className="font-mono text-[10px] text-zinc-400">
                    {inspectedRow.weakCount}W · {inspectedRow.resistCount}R ·{' '}
                    {inspectedRow.immuneCount}I
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {slots.map((slot, idx) => {
                    if (!slot.pokemon) return null;
                    const mult = inspectedRow.multipliers[idx] ?? 1;
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded border border-zinc-800/80 bg-zinc-950/70 px-2 py-0.5"
                      >
                        <span className="truncate capitalize text-zinc-300">
                          {formatLabel(slot.pokemon.name)}
                        </span>
                        <span
                          className={`ml-1 font-mono text-[10px] font-semibold ${
                            mult >= 2
                              ? 'text-rose-400'
                              : mult === 0
                                ? 'text-cyan-400'
                                : mult < 1
                                  ? 'text-emerald-400'
                                  : 'text-zinc-500'
                          }`}
                        >
                          {mult}×
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {/* Ethiack-style Folder-Tabbed Threat Alerts */}
            {summary.threats.length > 0 ? (
              <div className="space-y-2.5">
                {summary.threats.map((threat) => {
                  const isCritical = threat.severity === 'critical';
                  const teamList = slots
                    .filter((s) => s.pokemon)
                    .map((s) => s.pokemon!.name)
                    .join(', ');
                  return (
                    <div key={threat.type} className="relative pt-3">
                      <span
                        className={`absolute left-3 top-0 rounded-t-md border border-b-0 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${
                          isCritical
                            ? 'border-rose-500/60 bg-rose-950 text-rose-300'
                            : 'border-amber-500/50 bg-amber-950 text-amber-300'
                        }`}
                      >
                        {isCritical ? 'RISK_DETECTED!' : 'GAP_WARNING'} · {TYPE_ABBR[threat.type]}
                      </span>
                      <div
                        className={`rounded-xl rounded-tl-none border p-2.5 text-xs ${
                          isCritical
                            ? 'border-rose-500/50 bg-rose-500/10'
                            : 'border-amber-500/40 bg-amber-500/10'
                        }`}
                      >
                        <p className="text-[11px] font-medium text-zinc-200">
                          {threat.weakCount} member{threat.weakCount > 1 ? 's' : ''} weak to{' '}
                          <span className="capitalize font-semibold">{threat.type}</span>
                          {threat.unresisted ? ' (0 resists/immunities)' : ''}:
                        </p>
                        <p className="mt-0.5 text-[10px] capitalize text-zinc-400">
                          {threat.weakMembers.map(formatLabel).join(', ')}
                          {threat.quadWeakMembers.length > 0 &&
                            ` (4× on ${threat.quadWeakMembers.map(formatLabel).join(', ')})`}
                        </p>
                        <ClickSpark color={TYPE_HEX[threat.type]} className="mt-2">
                          <button
                            type="button"
                            onClick={() =>
                              queueChatPrompt(
                                `My current ${format} team (${teamList}) has a ${threat.type} weakness (${threat.weakMembers.join(', ')}). Suggest a good Pokémon that resists or covers ${threat.type} and explain why.`
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-950/90 px-2 py-1 font-mono text-[10px] text-zinc-200 hover:border-zinc-500 hover:bg-zinc-900"
                          >
                            <Sparkles className="h-3 w-3 text-red-400" />
                            Ask PokéI to cover {threat.type}
                          </button>
                        </ClickSpark>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-200">
                No stacked unresisted type weaknesses detected across your active slots.
              </div>
            )}

            {/* Tri-Type Core Detection */}
            <div>
              <h4 className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                :Core_Synergy
              </h4>
              <div className="space-y-1.5">
                {[...summary.completedCores, ...summary.partialCores].length === 0 ? (
                  <p className="rounded-lg border border-zinc-800/80 bg-zinc-900/40 p-2 text-[11px] text-zinc-400">
                    Add Fire/Water/Grass or Dragon/Steel/Fairy members to unlock classic defensive cores.
                  </p>
                ) : (
                  [...summary.completedCores, ...summary.partialCores].map((core) => (
                    <div
                      key={core.name}
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] ${
                        core.completed
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                          : 'border-zinc-800 bg-zinc-900/60 text-zinc-300'
                      }`}
                    >
                      <span className="font-medium">{core.name}</span>
                      <span className="font-mono text-[10px]">
                        {core.completed ? 'COMPLETE' : `Need ${core.missingTypes[0]}`}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Score Breakdown */}
            <div>
              <h4 className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                :Score_Breakdown ({summary.score}/100)
              </h4>
              <div className="grid grid-cols-2 gap-1.5">
                {summary.breakdown.map((b) => (
                  <div
                    key={b.label}
                    className="rounded-lg border border-zinc-800/80 bg-zinc-900/50 px-2 py-1.5"
                  >
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className="text-zinc-400">{b.label}</span>
                      <span className="text-zinc-200">
                        {b.points}/{b.max}
                      </span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-red-500"
                        style={{ width: `${Math.round((b.points / b.max) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
