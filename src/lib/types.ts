export const POKEMON_TYPES = [
  'normal',
  'fire',
  'water',
  'electric',
  'grass',
  'ice',
  'fighting',
  'poison',
  'ground',
  'flying',
  'psychic',
  'bug',
  'rock',
  'ghost',
  'dragon',
  'dark',
  'steel',
  'fairy',
] as const;

export type PokemonType = (typeof POKEMON_TYPES)[number];

export interface PokemonStat {
  name: 'hp' | 'attack' | 'defense' | 'special-attack' | 'special-defense' | 'speed';
  label: string;
  base: number;
}

export interface PokemonAbility {
  name: string;
  isHidden: boolean;
}

export interface PokemonMoveSummary {
  name: string;
  learnMethod: 'level-up' | 'machine' | 'egg' | 'tutor' | string;
  levelLearnedAt: number;
}

export interface EvolutionNode {
  id: number;
  name: string;
  sprite: string;
  trigger?: string;
  evolvesTo: EvolutionNode[];
}

export interface PokemonData {
  id: number;
  name: string;
  types: PokemonType[];
  stats: PokemonStat[];
  bst: number;
  abilities: PokemonAbility[];
  sprites: {
    frontDefault: string;
    officialArtwork: string;
    shinyArtwork: string;
  };
  height: number; // in meters
  weight: number; // in kg
  genus: string;
  flavorText: string;
  moves: PokemonMoveSummary[];
  evolutionChain?: EvolutionNode;
}

export interface TeamSlot {
  slotIndex: number;
  pokemon: PokemonData | null;
  ability: string;
  item: string;
  teraType: PokemonType | '';
  moves: string[];
}

export type EffectivenessMultiplier = 0 | 0.25 | 0.5 | 1 | 2 | 4;
