import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { streamText, tool, convertToModelMessages } from 'ai';
import { z } from 'zod';
import { fetchPokemon } from '@/lib/pokeapi';

export const maxDuration = 30;

export async function POST(req: Request) {
  const userApiKey = req.headers.get('x-gemini-api-key')?.trim();
  const apiKey = userApiKey || process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  if (!apiKey) {
    return Response.json(
      { error: 'Missing Gemini API key. Please add your key in the PokéI settings.' },
      { status: 401 }
    );
  }

  const google = createGoogleGenerativeAI({ apiKey });
  const { messages, teamContext } = await req.json();

  const systemPrompt = `You are PokéI (Pokémon + AI), an expert Pokédex assistant and competitive/in-game team builder.
You combine the clean data clarity of PokémonDB, the mechanical depth of Serebii, the lore of Bulbapedia, and the team-building synergy of richi3f's team planner.

Always use your tools to fetch real Pokémon data before answering stats, types, abilities, or lore questions.
When the user asks to add a Pokémon to their team, call \`add_to_team\`.
When the user asks to compare two Pokémon, call \`compare_pokemon\`.

Current user team context:
${teamContext || 'Empty team (0/6)'}`;

  const result = streamText({
    model: google('gemini-2.5-flash'),
    system: systemPrompt,
    messages: await convertToModelMessages(messages),
    tools: {
      lookup_pokemon: tool({
        description: 'Look up a Pokémon by name or National Dex ID to get its stats, types, abilities, lore, and evolution chain.',
        inputSchema: z.object({
          nameOrId: z.string().describe('The Pokémon name (e.g. "garchomp", "pikachu") or Dex number'),
        }),
        execute: async ({ nameOrId }) => {
          const pokemon = await fetchPokemon(nameOrId);
          return { pokemon };
        },
      }),
      compare_pokemon: tool({
        description: 'Compare two Pokémon side-by-side by fetching both of their stats, types, and abilities.',
        inputSchema: z.object({
          pokemonA: z.string().describe('First Pokémon name or ID'),
          pokemonB: z.string().describe('Second Pokémon name or ID'),
        }),
        execute: async ({ pokemonA, pokemonB }) => {
          const [a, b] = await Promise.all([fetchPokemon(pokemonA), fetchPokemon(pokemonB)]);
          return { pokemonA: a, pokemonB: b };
        },
      }),
      add_to_team: tool({
        description: 'Add a Pokémon to the user’s active 6-slot team.',
        inputSchema: z.object({
          nameOrId: z.string().describe('The Pokémon name or ID to add to the team'),
        }),
        execute: async ({ nameOrId }) => {
          const pokemon = await fetchPokemon(nameOrId);
          return { pokemon, action: 'add_to_team' as const };
        },
      }),
    },
  });

  return result.toUIMessageStreamResponse();
}
