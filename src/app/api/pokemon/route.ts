import { NextRequest, NextResponse } from 'next/server';
import { fetchAllPokemonNames, fetchPokemon } from '@/lib/pokeapi';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const list = searchParams.get('list');
  const query = searchParams.get('q');

  if (list === '1') {
    try {
      const pokemon = await fetchAllPokemonNames();
      return NextResponse.json({ pokemon });
    } catch {
      return NextResponse.json({ error: 'Failed to load Pokémon directory.' }, { status: 500 });
    }
  }

  if (!query || !query.trim()) {
    return NextResponse.json({ error: 'Missing query parameter `q`.' }, { status: 400 });
  }

  try {
    const pokemon = await fetchPokemon(query);
    return NextResponse.json({ pokemon });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Pokémon lookup failed.';
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
