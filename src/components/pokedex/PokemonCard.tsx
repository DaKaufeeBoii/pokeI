'use client';

import { useState } from 'react';
import { Sparkles, Plus, ArrowRight, RotateCw, Check } from 'lucide-react';
import { EvolutionNode, POKEMON_TYPES, PokemonData } from '@/lib/types';
import { getDefensiveMultiplier } from '@/lib/type-chart';
import { inferPokemonRole, TYPE_ABBR, TYPE_HEX } from '@/lib/team-analysis';
import { TypeBadge } from './TypeBadge';
import { StatBars } from './StatBars';
import { ClickSpark, DecryptedText, TiltedHoloCard } from '@/components/ui/TactileEffects';

interface PokemonCardProps {
  pokemon: PokemonData;
  onAddToTeam?: (pokemon: PokemonData) => void;
  inTeam?: boolean;
  compact?: boolean;
}

function formatName(name: string): string {
  return name
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function formatMultiplier(mult: number): { label: string; className: string } {
  if (mult === 0) {
    return {
      label: '0×',
      className: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
    };
  }
  if (mult === 0.25) {
    return {
      label: '¼×',
      className: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
    };
  }
  if (mult === 0.5) {
    return {
      label: '½×',
      className: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
    };
  }
  if (mult === 2) {
    return {
      label: '2×',
      className: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
    };
  }
  if (mult >= 4) {
    return {
      label: '4×',
      className: 'border-red-500/60 bg-red-500/25 text-red-200 font-bold',
    };
  }
  return {
    label: '1×',
    className: 'border-zinc-800 bg-zinc-900/50 text-zinc-500',
  };
}

function EvolutionTree({ node }: { node: EvolutionNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="flex flex-col items-center rounded-lg border border-zinc-800 bg-zinc-900/70 px-2 py-1">
        <img src={node.sprite} alt={node.name} className="h-8 w-8 object-contain" />
        <span className="text-[10px] capitalize text-zinc-300">{node.name}</span>
      </div>
      {node.evolvesTo.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {node.evolvesTo.map((child) => (
            <div key={child.id} className="flex items-center gap-1.5">
              <div className="flex flex-col items-center text-[9px] text-zinc-500">
                <ArrowRight className="h-3 w-3" />
                {child.trigger && <span className="capitalize">{child.trigger}</span>}
              </div>
              <EvolutionTree node={child} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PokemonCard({
  pokemon,
  onAddToTeam,
  inTeam = false,
  compact = false,
}: PokemonCardProps) {
  const [shiny, setShiny] = useState(false);
  const [flipped, setFlipped] = useState(false);

  const primaryType = pokemon.types[0] || 'normal';
  const secondaryType = pokemon.types[1] || primaryType;
  const primaryHex = TYPE_HEX[primaryType];
  const secondaryHex = TYPE_HEX[secondaryType];
  const role = inferPokemonRole(pokemon);

  const artwork =
    shiny && pokemon.sprites.shinyArtwork
      ? pokemon.sprites.shinyArtwork
      : pokemon.sprites.officialArtwork;

  const frontFace = (
    <div className="p-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* CRT + Pixel Grid Sprite Bay */}
          <div
            className="pokei-crt-grid pokei-scanlines relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/90 p-1.5"
            style={{
              boxShadow: `inset 0 0 22px ${primaryHex}22`,
            }}
          >
            {artwork && (
              <img
                src={artwork}
                alt={pokemon.name}
                className="relative z-10 h-full w-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)] transition-transform duration-300 hover:scale-110"
              />
            )}
            <ClickSpark color="#facc15" className="absolute right-1 top-1 z-20">
              <button
                type="button"
                onClick={() => setShiny((s) => !s)}
                title={shiny ? 'Show Normal Artwork' : 'Toggle Shiny Holo Foil'}
                className={`rounded-md border p-1 transition-all ${
                  shiny
                    ? 'border-amber-400/50 bg-amber-400/20 text-amber-300 shadow-[0_0_10px_rgba(250,204,21,0.35)]'
                    : 'border-transparent text-zinc-500 hover:bg-zinc-800/80 hover:text-zinc-200'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
              </button>
            </ClickSpark>
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <DecryptedText
                text={`#${String(pokemon.id).padStart(4, '0')}`}
                className="font-mono text-xs text-zinc-500"
              />
              <h3 className="text-lg font-bold tracking-tight text-zinc-100">
                {formatName(pokemon.name)}
              </h3>
              {shiny && (
                <span className="rounded border border-amber-400/40 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-amber-300">
                  Shiny
                </span>
              )}
            </div>
            {pokemon.genus && <p className="text-xs text-zinc-400">{pokemon.genus}</p>}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {pokemon.types.map((t) => (
                <TypeBadge key={t} type={t} size="sm" />
              ))}
              <span className="rounded-md border border-zinc-800 bg-zinc-900/90 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                {role}
              </span>
            </div>
          </div>
        </div>

        {/* Action Strip */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFlipped(true)}
            title="Flip card for 9×2 Type Defenses & Moves"
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900/90 px-2.5 py-1.5 font-mono text-[11px] font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:bg-zinc-800"
          >
            <RotateCw className="h-3 w-3" />
            Matchups
          </button>

          {onAddToTeam && (
            <ClickSpark color={primaryHex}>
              <button
                type="button"
                onClick={() => onAddToTeam(pokemon)}
                className={`group inline-flex shrink-0 items-center overflow-hidden rounded-lg border text-xs font-semibold transition-all ${
                  inTeam
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                    : 'border-red-500/50 bg-red-600 text-white shadow-sm hover:bg-red-500'
                }`}
              >
                <span
                  className={`flex h-full items-center justify-center px-2 py-1.5 ${
                    inTeam ? 'bg-emerald-500/20' : 'bg-black/20'
                  }`}
                >
                  {inTeam ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                </span>
                <span className="px-2.5 py-1.5 font-mono text-[11px]">
                  {inTeam ? 'In Party' : 'Add to Team'}
                </span>
              </button>
            </ClickSpark>
          )}
        </div>
      </div>

      {/* Stats & Abilities */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <StatBars stats={pokemon.stats} bst={pokemon.bst} />

        <div className="flex flex-col justify-between space-y-3 text-xs">
          <div>
            <h4 className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
              :Abilities
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {pokemon.abilities.map((a) => (
                <span
                  key={a.name}
                  className={`rounded-md border px-2 py-0.5 capitalize ${
                    a.isHidden
                      ? 'border-purple-500/30 bg-purple-500/10 text-purple-300'
                      : 'border-zinc-700 bg-zinc-900 text-zinc-300'
                  }`}
                >
                  {a.name.replace(/-/g, ' ')}
                  {a.isHidden && ' (HA)'}
                </span>
              ))}
            </div>
          </div>

          <div className="flex gap-4 font-mono text-[11px] text-zinc-400">
            <div>
              <span className="text-zinc-500">HT</span> {pokemon.height}m
            </div>
            <div>
              <span className="text-zinc-500">WT</span> {pokemon.weight}kg
            </div>
            <div>
              <span className="text-zinc-500">BST</span> {pokemon.bst}
            </div>
          </div>

          {!compact && pokemon.flavorText && (
            <p className="rounded-lg border border-zinc-800/80 bg-zinc-900/50 p-2.5 italic leading-relaxed text-zinc-300">
              &ldquo;{pokemon.flavorText}&rdquo;
            </p>
          )}
        </div>
      </div>

      {/* Evolution Chain */}
      {!compact && pokemon.evolutionChain && pokemon.evolutionChain.evolvesTo.length > 0 && (
        <div className="mt-4 border-t border-zinc-800/80 pt-3">
          <h4 className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
            :Evolution_Chain
          </h4>
          <EvolutionTree node={pokemon.evolutionChain} />
        </div>
      )}
    </div>
  );

  const primaryAbility = pokemon.abilities[0]?.name;
  const backFace = (
    <div className="p-4">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-800/80 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-zinc-500">
            #{String(pokemon.id).padStart(4, '0')}
          </span>
          <h3 className="text-sm font-bold text-zinc-100">
            {formatName(pokemon.name)} — Tactical Sheet
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setFlipped(false)}
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-[11px] text-zinc-300 hover:bg-zinc-800"
        >
          <RotateCw className="h-3 w-3" />
          Card Front
        </button>
      </div>

      {/* PokémonDB-style compact 9x2 Type Defenses grid (clear red/emerald polarity) */}
      <div className="mt-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
            :Type_Defenses{' '}
            {primaryAbility ? `(${primaryAbility.replace(/-/g, ' ')})` : ''}
          </span>
          <span className="font-mono text-[10px] text-zinc-500">
            <span className="text-rose-300">Red=Weak</span> ·{' '}
            <span className="text-emerald-300">Green=Resist</span> ·{' '}
            <span className="text-cyan-300">Cyan=Immune</span>
          </span>
        </div>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-9">
          {POKEMON_TYPES.map((atkType) => {
            const mult = getDefensiveMultiplier(atkType, pokemon.types, primaryAbility);
            const { label, className } = formatMultiplier(mult);
            return (
              <div
                key={atkType}
                className={`flex flex-col items-center rounded-lg border px-1 py-1.5 font-mono text-[10px] ${className}`}
              >
                <span
                  className="font-bold tracking-wider"
                  style={{ color: TYPE_HEX[atkType] }}
                >
                  {TYPE_ABBR[atkType]}
                </span>
                <span className="mt-0.5 text-[11px]">{label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sample Moves */}
      {pokemon.moves.length > 0 && (
        <div className="mt-4">
          <h4 className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
            :Notable_Moves ({pokemon.moves.length} loaded)
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {pokemon.moves.slice(0, 14).map((m) => (
              <span
                key={`${m.name}-${m.learnMethod}`}
                className="rounded-md border border-zinc-800 bg-zinc-900/80 px-2 py-0.5 text-[11px] capitalize text-zinc-300"
              >
                {m.name.replace(/-/g, ' ')}
                {m.levelLearnedAt > 0 && (
                  <span className="ml-1 font-mono text-[9px] text-zinc-500">
                    Lv{m.levelLearnedAt}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <TiltedHoloCard
      accentColor={primaryHex}
      secondaryColor={secondaryHex}
      holoActive={shiny}
      flipped={flipped}
      front={frontFace}
      back={backFace}
    />
  );
}
