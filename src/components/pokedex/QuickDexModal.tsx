'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, Plus, Loader2 } from 'lucide-react';
import { useTeamStore } from '@/store/useTeamStore';
import { PokemonData } from '@/lib/types';

interface DirectoryEntry {
  name: string;
  id: number;
}

const FEATURED_SLUGS = [
  'garchomp',
  'dragapult',
  'gholdengo',
  'incineroar',
  'rillaboom',
  'pelipper',
  'corviknight',
  'kingambit',
  'rotom-wash',
  'amoonguss',
  'tyranitar',
  'volcarona',
];

function formatName(slug: string): string {
  return slug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function QuickDexDialog({
  directory,
  loadingDir,
  onDirectoryLoaded,
}: {
  directory: DirectoryEntry[];
  loadingDir: boolean;
  onDirectoryLoaded: (entries: DirectoryEntry[]) => void;
}) {
  const { quickSearchTargetSlot, closeQuickSearch, addPokemon } = useTeamStore();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [addingSlug, setAddingSlug] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (directory.length > 0) return;
    let cancelled = false;
    fetch('/api/pokemon?list=1')
      .then((res) => (res.ok ? res.json() : { pokemon: [] }))
      .then((data: { pokemon?: DirectoryEntry[] }) => {
        if (!cancelled && data.pokemon && data.pokemon.length > 0) {
          onDirectoryLoaded(data.pokemon);
        }
      })
      .catch(() => {
        // Fallback silently; direct exact lookup still works
      });
    return () => {
      cancelled = true;
    };
  }, [directory.length, onDirectoryLoaded]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      if (directory.length > 0) {
        const featured = FEATURED_SLUGS.map((slug) =>
          directory.find((d) => d.name === slug)
        ).filter((d): d is DirectoryEntry => Boolean(d));
        if (featured.length > 0) return featured;
      }
      return FEATURED_SLUGS.map((name, i) => ({ name, id: i + 1 }));
    }

    if (directory.length === 0) {
      return [{ name: q.replace(/\s+/g, '-'), id: 0 }];
    }

    const startsWith: DirectoryEntry[] = [];
    const includes: DirectoryEntry[] = [];
    for (const item of directory) {
      if (item.name.startsWith(q) || String(item.id) === q) {
        startsWith.push(item);
      } else if (item.name.includes(q.replace(/\s+/g, '-'))) {
        includes.push(item);
      }
      if (startsWith.length + includes.length >= 20) break;
    }
    const merged = [...startsWith, ...includes].slice(0, 14);
    return merged.length > 0 ? merged : [{ name: q.replace(/\s+/g, '-'), id: 0 }];
  }, [query, directory]);

  const clampedIndex = Math.min(activeIndex, Math.max(0, results.length - 1));

  const handleSelect = async (slug: string) => {
    setAddingSlug(slug);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/pokemon?q=${encodeURIComponent(slug)}`);
      const data = (await res.json()) as { pokemon?: PokemonData; error?: string };
      if (!res.ok || !data.pokemon) {
        setErrorMsg(data.error || `Could not find "${slug}".`);
        return;
      }
      const outcome = addPokemon(
        data.pokemon,
        quickSearchTargetSlot !== null ? quickSearchTargetSlot : undefined
      );
      if (!outcome.added) {
        setErrorMsg('All 6 party slots are full. Remove a Pokémon or swap a specific slot.');
        return;
      }
      closeQuickSearch();
    } catch {
      setErrorMsg('Network error while looking up Pokémon.');
    } finally {
      setAddingSlug(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 p-4 pt-16 backdrop-blur-sm"
      onClick={closeQuickSearch}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/95 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-zinc-800 px-4 py-3">
          <Search className="h-4 w-4 text-red-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(results.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && results[clampedIndex]) {
                e.preventDefault();
                handleSelect(results[clampedIndex].name);
              }
            }}
            placeholder={
              quickSearchTargetSlot !== null
                ? `Add Pokémon to Slot ${quickSearchTargetSlot + 1} (name or #Dex)...`
                : 'Quick search any Pokémon to add to party (name or #Dex)...'
            }
            className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          {loadingDir && <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-500" />}
          <button
            type="button"
            onClick={closeQuickSearch}
            className="rounded-md p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="border-b border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}

        <div className="relative max-h-80 space-y-1 overflow-y-auto p-2">
          <div className="px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-zinc-500">
            {query.trim() ? ':Search_Results' : ':Popular_Competitive_Picks'}
          </div>
          {results.map((entry, idx) => {
            const isSelected = idx === clampedIndex;
            const isAdding = addingSlug === entry.name;
            return (
              <button
                key={`${entry.name}-${entry.id}`}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleSelect(entry.name)}
                disabled={addingSlug !== null}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition-all ${
                  isSelected
                    ? 'border-red-500/50 bg-zinc-900 text-white shadow-sm'
                    : 'border-transparent bg-zinc-900/30 text-zinc-300 hover:bg-zinc-900/60'
                }`}
              >
                <div className="flex items-center gap-3">
                  {entry.id > 0 ? (
                    <img
                      src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${entry.id}.png`}
                      alt={entry.name}
                      className="h-8 w-8 object-contain"
                    />
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800 font-mono text-xs text-zinc-500">
                      ?
                    </div>
                  )}
                  <div>
                    <p className="text-xs font-semibold capitalize">{formatName(entry.name)}</p>
                    {entry.id > 0 && (
                      <p className="font-mono text-[10px] text-zinc-500">
                        #{String(entry.id).padStart(4, '0')}
                      </p>
                    )}
                  </div>
                </div>

                <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-700/80 bg-zinc-950 px-2 py-1 font-mono text-[10px] text-zinc-300">
                  {isAdding ? (
                    <Loader2 className="h-3 w-3 animate-spin text-red-400" />
                  ) : (
                    <Plus className="h-3 w-3 text-red-400" />
                  )}
                  {quickSearchTargetSlot !== null ? `Slot ${quickSearchTargetSlot + 1}` : 'Add'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-zinc-800/80 bg-zinc-950 px-4 py-2 font-mono text-[10px] text-zinc-500">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1 py-0.5 text-zinc-300">
                ↑↓
              </kbd>{' '}
              Navigate
            </span>
            <span>
              <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1 py-0.5 text-zinc-300">
                Enter
              </kbd>{' '}
              Add to Party
            </span>
          </div>
          <span>
            <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1 py-0.5 text-zinc-300">
              Esc
            </kbd>{' '}
            Close
          </span>
        </div>
      </div>
    </div>
  );
}

export function QuickDexModal() {
  const { quickSearchOpen, closeQuickSearch, openQuickSearch } = useTeamStore();
  const [directory, setDirectory] = useState<DirectoryEntry[]>([]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (useTeamStore.getState().quickSearchOpen) {
          closeQuickSearch();
        } else {
          openQuickSearch(null);
        }
      } else if (e.key === 'Escape' && useTeamStore.getState().quickSearchOpen) {
        closeQuickSearch();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeQuickSearch, openQuickSearch]);

  if (!quickSearchOpen) return null;

  return (
    <QuickDexDialog
      directory={directory}
      loadingDir={directory.length === 0}
      onDirectoryLoaded={setDirectory}
    />
  );
}
