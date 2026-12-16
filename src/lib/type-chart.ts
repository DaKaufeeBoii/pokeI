import { POKEMON_TYPES, PokemonType, TeamSlot } from './types';

// Attacking type -> Defending type -> Multiplier
const TYPE_CHART: Record<PokemonType, Partial<Record<PokemonType, number>>> = {
  normal: { rock: 0.5, ghost: 0, steel: 0.5 },
  fire: { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
  water: { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
  grass: {
    fire: 0.5,
    water: 2,
    grass: 0.5,
    poison: 0.5,
    ground: 2,
    flying: 0.5,
    bug: 0.5,
    rock: 2,
    dragon: 0.5,
    steel: 0.5,
  },
  ice: { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
  fighting: {
    normal: 2,
    ice: 2,
    poison: 0.5,
    flying: 0.5,
    psychic: 0.5,
    bug: 0.5,
    rock: 2,
    ghost: 0,
    dark: 2,
    steel: 2,
    fairy: 0.5,
  },
  poison: { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
  ground: { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
  flying: { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
  bug: {
    fire: 0.5,
    grass: 2,
    fighting: 0.5,
    poison: 0.5,
    flying: 0.5,
    psychic: 2,
    ghost: 0.5,
    dark: 2,
    steel: 0.5,
    fairy: 0.5,
  },
  rock: { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon: { dragon: 2, steel: 0.5, fairy: 0 },
  dark: { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel: { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
  fairy: { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
};

const ABILITY_IMMUNITIES: Record<string, PokemonType[]> = {
  levitate: ['ground'],
  'earth-eater': ['ground'],
  'flash-fire': ['fire'],
  'well-baked-body': ['fire'],
  'water-absorb': ['water'],
  'storm-drain': ['water'],
  'dry-skin': ['water'],
  'volt-absorb': ['electric'],
  'lightning-rod': ['electric'],
  'motor-drive': ['electric'],
  'sap-sipper': ['grass'],
};

/**
 * Computes the defensive multiplier of an attacking type against a defending Pokémon's types and optional ability.
 */
export function getDefensiveMultiplier(
  attackingType: PokemonType,
  defendingTypes: PokemonType[],
  ability?: string
): number {
  const normalizedAbility = ability?.toLowerCase().replace(/\s+/g, '-');
  if (normalizedAbility && ABILITY_IMMUNITIES[normalizedAbility]?.includes(attackingType)) {
    return 0;
  }

  let multiplier = 1;
  for (const defType of defendingTypes) {
    const mod = TYPE_CHART[attackingType]?.[defType] ?? 1;
    multiplier *= mod;
  }

  if (normalizedAbility === 'thick-fat' && (attackingType === 'fire' || attackingType === 'ice')) {
    multiplier *= 0.5;
  }

  if (normalizedAbility === 'wonder-guard' && multiplier < 2) {
    return 0;
  }

  return multiplier;
}

export interface TeamCoverageRow {
  type: PokemonType;
  weakCount: number; // 2x or 4x
  resistCount: number; // 0.5x or 0.25x
  immuneCount: number; // 0x
  netScore: number; // resistCount + immuneCount * 1.5 - weakCount
  multipliers: (number | null)[]; // per slot (null if empty)
}

/**
 * Analyzes defensive coverage across all 18 types for a 6-slot team.
 */
export function analyzeTeamDefense(slots: TeamSlot[]): TeamCoverageRow[] {
  return POKEMON_TYPES.map((atkType) => {
    let weakCount = 0;
    let resistCount = 0;
    let immuneCount = 0;

    const multipliers = slots.map((slot) => {
      if (!slot.pokemon) return null;
      const mult = getDefensiveMultiplier(atkType, slot.pokemon.types, slot.ability);
      if (mult >= 2) weakCount++;
      else if (mult === 0) immuneCount++;
      else if (mult < 1) resistCount++;
      return mult;
    });

    return {
      type: atkType,
      weakCount,
      resistCount,
      immuneCount,
      netScore: resistCount + immuneCount * 1.5 - weakCount,
      multipliers,
    };
  });
}

export const TYPE_COLORS: Record<PokemonType, { bg: string; text: string; border: string }> = {
  normal: { bg: 'bg-stone-500/20', text: 'text-stone-300', border: 'border-stone-500/40' },
  fire: { bg: 'bg-orange-500/20', text: 'text-orange-300', border: 'border-orange-500/40' },
  water: { bg: 'bg-sky-500/20', text: 'text-sky-300', border: 'border-sky-500/40' },
  electric: { bg: 'bg-yellow-500/20', text: 'text-yellow-300', border: 'border-yellow-500/40' },
  grass: { bg: 'bg-emerald-500/20', text: 'text-emerald-300', border: 'border-emerald-500/40' },
  ice: { bg: 'bg-cyan-400/20', text: 'text-cyan-200', border: 'border-cyan-400/40' },
  fighting: { bg: 'bg-red-600/20', text: 'text-red-300', border: 'border-red-600/40' },
  poison: { bg: 'bg-purple-500/20', text: 'text-purple-300', border: 'border-purple-500/40' },
  ground: { bg: 'bg-amber-600/20', text: 'text-amber-300', border: 'border-amber-600/40' },
  flying: { bg: 'bg-indigo-400/20', text: 'text-indigo-200', border: 'border-indigo-400/40' },
  psychic: { bg: 'bg-pink-500/20', text: 'text-pink-300', border: 'border-pink-500/40' },
  bug: { bg: 'bg-lime-500/20', text: 'text-lime-300', border: 'border-lime-500/40' },
  rock: { bg: 'bg-yellow-700/20', text: 'text-yellow-200', border: 'border-yellow-700/40' },
  ghost: { bg: 'bg-violet-600/20', text: 'text-violet-300', border: 'border-violet-600/40' },
  dragon: { bg: 'bg-indigo-600/20', text: 'text-indigo-300', border: 'border-indigo-600/40' },
  dark: { bg: 'bg-zinc-700/40', text: 'text-zinc-300', border: 'border-zinc-500/40' },
  steel: { bg: 'bg-slate-400/20', text: 'text-slate-200', border: 'border-slate-400/40' },
  fairy: { bg: 'bg-rose-400/20', text: 'text-rose-200', border: 'border-rose-400/40' },
};
