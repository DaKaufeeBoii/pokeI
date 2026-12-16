import { getDefensiveMultiplier, analyzeTeamDefense } from './type-chart';
import { POKEMON_TYPES, PokemonData, PokemonType, TeamSlot } from './types';

export const TYPE_ABBR: Record<PokemonType, string> = {
  normal: 'NOR',
  fire: 'FIR',
  water: 'WAT',
  electric: 'ELE',
  grass: 'GRA',
  ice: 'ICE',
  fighting: 'FIG',
  poison: 'POI',
  ground: 'GRO',
  flying: 'FLY',
  psychic: 'PSY',
  bug: 'BUG',
  rock: 'ROC',
  ghost: 'GHO',
  dragon: 'DRA',
  dark: 'DAR',
  steel: 'STE',
  fairy: 'FAI',
};

export const TYPE_HEX: Record<PokemonType, string> = {
  normal: '#a8a29e',
  fire: '#f97316',
  water: '#38bdf8',
  electric: '#facc15',
  grass: '#34d399',
  ice: '#67e8f9',
  fighting: '#ef4444',
  poison: '#c084fc',
  ground: '#d97706',
  flying: '#818cf8',
  psychic: '#f472b6',
  bug: '#a3e635',
  rock: '#ca8a04',
  ghost: '#8b5cf6',
  dragon: '#6366f1',
  dark: '#71717a',
  steel: '#94a3b8',
  fairy: '#fb7185',
};

export function inferPokemonRole(pokemon: PokemonData): string {
  const byName = Object.fromEntries(pokemon.stats.map((s) => [s.name, s.base])) as Record<
    string,
    number
  >;
  const hp = byName.hp ?? 70;
  const atk = byName.attack ?? 70;
  const def = byName.defense ?? 70;
  const spa = byName['special-attack'] ?? 70;
  const spd = byName['special-defense'] ?? 70;
  const spe = byName.speed ?? 70;

  const bulk = hp + (def + spd) / 2;

  if (spe >= 100 && Math.max(atk, spa) >= 95) {
    if (Math.abs(atk - spa) <= 15) return 'Mixed Sweeper';
    return atk > spa ? 'Fast Physical' : 'Fast Special';
  }
  if (bulk >= 195 && Math.max(atk, spa) < 100) {
    return def >= spd ? 'Physical Wall' : 'Special Wall';
  }
  if (Math.max(atk, spa) >= 110 && bulk >= 165) {
    return atk >= spa ? 'Physical Tank' : 'Special Tank';
  }
  if (Math.max(atk, spa) >= 105) {
    return atk >= spa ? 'Wallbreaker' : 'Special Breaker';
  }
  if (bulk >= 175) return 'Bulky Support';
  return 'Flex / Utility';
}

export interface CoreDetection {
  name: string;
  types: PokemonType[];
  completed: boolean;
  presentTypes: PokemonType[];
  missingTypes: PokemonType[];
}

const CORE_DEFINITIONS: { name: string; types: PokemonType[] }[] = [
  { name: 'Fire · Water · Grass', types: ['fire', 'water', 'grass'] },
  { name: 'Dragon · Steel · Fairy', types: ['dragon', 'steel', 'fairy'] },
  { name: 'Fighting · Psychic · Dark', types: ['fighting', 'psychic', 'dark'] },
];

export function detectTeamCores(slots: TeamSlot[]): CoreDetection[] {
  const present = new Set<PokemonType>();
  for (const s of slots) {
    if (s.pokemon) {
      s.pokemon.types.forEach((t) => present.add(t));
    }
  }

  return CORE_DEFINITIONS.map((core) => {
    const presentTypes = core.types.filter((t) => present.has(t));
    const missingTypes = core.types.filter((t) => !present.has(t));
    return {
      name: core.name,
      types: core.types,
      completed: missingTypes.length === 0,
      presentTypes,
      missingTypes,
    };
  });
}

export interface ThreatAlert {
  type: PokemonType;
  severity: 'critical' | 'warning';
  weakCount: number;
  quadWeakMembers: string[];
  weakMembers: string[];
  unresisted: boolean;
}

export interface TeamScoreSummary {
  score: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  activeCount: number;
  completedCores: CoreDetection[];
  partialCores: CoreDetection[];
  threats: ThreatAlert[];
  breakdown: {
    label: string;
    points: number;
    max: number;
  }[];
}

export function computeTeamSummary(slots: TeamSlot[]): TeamScoreSummary {
  const filled = slots.filter((s) => s.pokemon !== null);
  const activeCount = filled.length;

  if (activeCount === 0) {
    return {
      score: 0,
      grade: 'D',
      activeCount: 0,
      completedCores: [],
      partialCores: [],
      threats: [],
      breakdown: [
        { label: 'Roster', points: 0, max: 30 },
        { label: 'Type Synergy', points: 0, max: 35 },
        { label: 'Speed & Offense', points: 0, max: 20 },
        { label: 'Core Bonus', points: 0, max: 15 },
      ],
    };
  }

  const coverage = analyzeTeamDefense(slots);
  const cores = detectTeamCores(slots);
  const completedCores = cores.filter((c) => c.completed);
  const partialCores = cores.filter((c) => !c.completed && c.presentTypes.length === 2);

  // Roster completeness (max 30)
  const rosterPoints = Math.round((activeCount / 6) * 30);

  // Defensive synergy (max 35): penalize unresisted weaknesses and stacked threats
  let defensiveScore = 35;
  const threats: ThreatAlert[] = [];

  for (const row of coverage) {
    const unresisted = row.weakCount > 0 && row.resistCount === 0 && row.immuneCount === 0;
    const weakMembers: string[] = [];
    const quadWeakMembers: string[] = [];

    slots.forEach((slot) => {
      if (!slot.pokemon) return;
      const mult = getDefensiveMultiplier(row.type, slot.pokemon.types, slot.ability);
      if (mult >= 4) {
        quadWeakMembers.push(slot.pokemon.name);
        weakMembers.push(slot.pokemon.name);
      } else if (mult >= 2) {
        weakMembers.push(slot.pokemon.name);
      }
    });

    if (row.weakCount >= 3 || (unresisted && row.weakCount >= 2) || quadWeakMembers.length >= 2) {
      threats.push({
        type: row.type,
        severity: (row.weakCount >= 3 && unresisted) || quadWeakMembers.length >= 2 ? 'critical' : 'warning',
        weakCount: row.weakCount,
        quadWeakMembers,
        weakMembers,
        unresisted,
      });
    }

    if (row.weakCount >= 3 && unresisted) defensiveScore -= 7;
    else if (row.weakCount >= 3) defensiveScore -= 4;
    else if (unresisted && row.weakCount >= 2) defensiveScore -= 3;
    else if (row.resistCount + row.immuneCount >= 2) defensiveScore += 0.5;
  }

  const clampedDefense = Math.max(0, Math.min(35, Math.round(defensiveScore)));

  // Speed & Offensive mix (max 20)
  const speeds = filled.map((s) => s.pokemon!.stats.find((st) => st.name === 'speed')?.base ?? 0);
  const maxSpeed = Math.max(...speeds, 0);
  const hasPhysical = filled.some((s) => {
    const atk = s.pokemon!.stats.find((st) => st.name === 'attack')?.base ?? 0;
    return atk >= 95;
  });
  const hasSpecial = filled.some((s) => {
    const spa = s.pokemon!.stats.find((st) => st.name === 'special-attack')?.base ?? 0;
    return spa >= 95;
  });
  const speedPts = maxSpeed >= 110 ? 10 : maxSpeed >= 90 ? 7 : 4;
  const mixPts = (hasPhysical ? 5 : 2) + (hasSpecial ? 5 : 2);
  const offensePoints = Math.min(20, speedPts + mixPts);

  // Core bonus (max 15)
  const corePoints = Math.min(
    15,
    completedCores.length * 10 + partialCores.length * 4 + (activeCount >= 4 ? 3 : 0)
  );

  const score = Math.max(0, Math.min(100, rosterPoints + clampedDefense + offensePoints + corePoints));
  const grade: TeamScoreSummary['grade'] =
    score >= 90 ? 'S' : score >= 78 ? 'A' : score >= 62 ? 'B' : score >= 45 ? 'C' : 'D';

  threats.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    return b.weakCount - a.weakCount;
  });

  return {
    score,
    grade,
    activeCount,
    completedCores,
    partialCores,
    threats: threats.slice(0, 4),
    breakdown: [
      { label: 'Roster', points: rosterPoints, max: 30 },
      { label: 'Defense', points: clampedDefense, max: 35 },
      { label: 'Offense', points: offensePoints, max: 20 },
      { label: 'Cores', points: corePoints, max: 15 },
    ],
  };
}

export interface ParsedShowdownEntry {
  name: string;
  item: string;
  ability: string;
  teraType: PokemonType | '';
  moves: string[];
}

/**
 * Parses a Pokémon Showdown team paste into structured entries (max 6).
 */
export function parseShowdownImport(paste: string): ParsedShowdownEntry[] {
  const blocks = paste
    .trim()
    .split(/\n\s*\n+/)
    .map((b) => b.trim())
    .filter(Boolean)
    .slice(0, 6);

  return blocks
    .map((block): ParsedShowdownEntry | null => {
      const lines = block
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) return null;

      // First line formats:
      // "Garchomp @ Rocky Helmet"
      // "Landorus-Therian (M) @ Choice Scarf"
      // "Nickname (Garchomp) (F) @ Leftovers"
      const [leftPart, itemPart] = lines[0].split('@').map((s) => s.trim());
      let speciesRaw = leftPart
        .replace(/\s*\((M|F)\)\s*$/i, '')
        .trim();
      const nickMatch = speciesRaw.match(/^.+\(([^()]+)\)$/);
      if (nickMatch) {
        speciesRaw = nickMatch[1].trim();
      }
      const name = speciesRaw.toLowerCase().replace(/\s+/g, '-');

      let ability = '';
      let teraType: PokemonType | '' = '';
      const moves: string[] = [];

      for (const line of lines.slice(1)) {
        if (/^Ability:/i.test(line)) {
          ability = line.replace(/^Ability:/i, '').trim().toLowerCase().replace(/\s+/g, '-');
        } else if (/^Tera Type:/i.test(line)) {
          const rawType = line.replace(/^Tera Type:/i, '').trim().toLowerCase();
          if ((POKEMON_TYPES as readonly string[]).includes(rawType)) {
            teraType = rawType as PokemonType;
          }
        } else if (line.startsWith('-')) {
          const moveName = line.slice(1).trim().toLowerCase().replace(/\s+/g, '-');
          if (moveName && moves.length < 4) moves.push(moveName);
        }
      }

      return {
        name,
        item: itemPart || '',
        ability,
        teraType,
        moves,
      };
    })
    .filter((entry): entry is ParsedShowdownEntry => entry !== null && entry.name.length > 0);
}

/**
 * Encodes team member slugs into a compact URL hash (#team=garchomp,rotom-wash,...)
 */
export function encodeTeamHash(slots: TeamSlot[]): string {
  const names = slots.map((s) => s.pokemon?.name ?? '').filter(Boolean);
  if (names.length === 0) return '';
  return `#team=${names.map((n) => encodeURIComponent(n)).join(',')}`;
}

export function decodeTeamHash(hash: string): string[] {
  if (!hash || !hash.includes('team=')) return [];
  const raw = hash.replace(/^#/, '');
  const params = new URLSearchParams(raw);
  const team = params.get('team');
  if (!team) return [];
  return team
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 6);
}
