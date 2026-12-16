import { EvolutionNode, PokemonData, PokemonMoveSummary, PokemonStat, PokemonType } from './types';

const POKEAPI_BASE = 'https://pokeapi.co/api/v2';

const STAT_LABELS: Record<string, string> = {
  hp: 'HP',
  attack: 'Atk',
  defense: 'Def',
  'special-attack': 'SpA',
  'special-defense': 'SpD',
  speed: 'Spe',
};

function extractIdFromUrl(url: string): number {
  const match = url.match(/\/(\d+)\/?$/);
  return match ? Number(match[1]) : 0;
}

interface RawEvoDetail {
  min_level?: number | null;
  item?: { name: string } | null;
  trigger?: { name: string } | null;
  min_happiness?: number | null;
}

interface RawChainNode {
  species: { name: string; url: string };
  evolution_details?: RawEvoDetail[];
  evolves_to?: RawChainNode[];
}

interface RawSpeciesEntry {
  language: { name: string };
  genus?: string;
  flavor_text?: string;
}

interface RawPokemonStatEntry {
  stat: { name: PokemonStat['name'] | string };
  base_stat: number;
}

interface RawPokemonMoveEntry {
  move: { name: string };
  version_group_details?: {
    move_learn_method?: { name: string };
    level_learned_at?: number;
  }[];
}

interface RawPokemonTypeEntry {
  type: { name: string };
}

interface RawPokemonAbilityEntry {
  ability: { name: string };
  is_hidden: boolean;
}

function formatEvoTrigger(details?: RawEvoDetail[]): string | undefined {
  if (!details || details.length === 0) return undefined;
  const d = details[0];
  if (d.min_level) return `Lv. ${d.min_level}`;
  if (d.item?.name) return d.item.name.replace(/-/g, ' ');
  if (d.trigger?.name === 'trade') return 'Trade';
  if (d.min_happiness) return 'Friendship';
  return d.trigger?.name?.replace(/-/g, ' ');
}

function parseEvolutionChain(node: RawChainNode): EvolutionNode {
  const id = extractIdFromUrl(node.species.url);
  return {
    id,
    name: node.species.name,
    sprite: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`,
    trigger: formatEvoTrigger(node.evolution_details),
    evolvesTo: (node.evolves_to || []).map(parseEvolutionChain),
  };
}

export async function fetchPokemon(nameOrId: string | number): Promise<PokemonData> {
  const query = String(nameOrId).trim().toLowerCase().replace(/\s+/g, '-');
  const res = await fetch(`${POKEAPI_BASE}/pokemon/${encodeURIComponent(query)}`, {
    next: { revalidate: 86400 },
  });

  if (!res.ok) {
    throw new Error(`Pokémon "${nameOrId}" not found (HTTP ${res.status})`);
  }

  const data = await res.json();

  // Fetch species for Bulbapedia-style lore & evolution chain
  let genus = '';
  let flavorText = '';
  let evolutionChain: EvolutionNode | undefined;

  try {
    const speciesRes = await fetch(data.species.url, { next: { revalidate: 86400 } });
    if (speciesRes.ok) {
      const species = await speciesRes.json();
      const enGenus = (species.genera as RawSpeciesEntry[] | undefined)?.find(
        (g) => g.language.name === 'en'
      );
      genus = enGenus?.genus || '';

      const enFlavor = (species.flavor_text_entries as RawSpeciesEntry[] | undefined)?.findLast(
        (f) => f.language.name === 'en'
      );
      flavorText = (enFlavor?.flavor_text || '').replace(/[\f\n\r]+/g, ' ').trim();

      if (species.evolution_chain?.url) {
        const evoRes = await fetch(species.evolution_chain.url, { next: { revalidate: 86400 } });
        if (evoRes.ok) {
          const evoData = await evoRes.json();
          evolutionChain = parseEvolutionChain(evoData.chain);
        }
      }
    }
  } catch {
    // Non-fatal if species/evo fails
  }

  const stats: PokemonStat[] = (data.stats as RawPokemonStatEntry[]).map((s) => ({
    name: s.stat.name as PokemonStat['name'],
    label: STAT_LABELS[s.stat.name] || s.stat.name,
    base: s.base_stat,
  }));

  const bst = stats.reduce((acc, s) => acc + s.base, 0);

  const moves: PokemonMoveSummary[] = (data.moves as RawPokemonMoveEntry[]).slice(0, 60).map((m) => {
    const latestDetail = m.version_group_details?.[m.version_group_details.length - 1];
    return {
      name: m.move.name,
      learnMethod: latestDetail?.move_learn_method?.name || 'level-up',
      levelLearnedAt: latestDetail?.level_learned_at || 0,
    };
  });

  return {
    id: data.id,
    name: data.name,
    types: (data.types as RawPokemonTypeEntry[]).map((t) => t.type.name as PokemonType),
    stats,
    bst,
    abilities: (data.abilities as RawPokemonAbilityEntry[]).map((a) => ({
      name: a.ability.name,
      isHidden: a.is_hidden,
    })),
    sprites: {
      frontDefault: data.sprites?.front_default || '',
      officialArtwork:
        data.sprites?.other?.['official-artwork']?.front_default ||
        data.sprites?.front_default ||
        '',
      shinyArtwork:
        data.sprites?.other?.['official-artwork']?.front_shiny ||
        data.sprites?.front_shiny ||
        '',
    },
    height: data.height / 10,
    weight: data.weight / 10,
    genus,
    flavorText,
    moves,
    evolutionChain,
  };
}

export async function fetchAllPokemonNames(): Promise<{ name: string; id: number }[]> {
  const res = await fetch(`${POKEAPI_BASE}/pokemon?limit=1025`, {
    next: { revalidate: 86400 },
  });
  if (!res.ok) return [];
  const data = await res.json();
  return (data.results || []).map((r: { name: string; url: string }) => ({
    name: r.name,
    id: extractIdFromUrl(r.url),
  }));
}
