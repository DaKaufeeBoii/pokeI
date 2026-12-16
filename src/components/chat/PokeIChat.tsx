'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import {
  Send,
  Sparkles,
  Bot,
  User,
  KeyRound,
  Check,
  Search,
  Zap,
  Loader2,
  X,
} from 'lucide-react';
import { useTeamStore } from '@/store/useTeamStore';
import { PokemonCard } from '@/components/pokedex/PokemonCard';
import { PokemonData } from '@/lib/types';
import { TYPE_HEX } from '@/lib/team-analysis';
import {
  AuroraBackdrop,
  ClickSpark,
  DecryptedText,
  ShinyText,
  SpotlightCard,
} from '@/components/ui/TactileEffects';

const API_KEY_STORAGE = 'pokei-gemini-api-key';
const API_KEY_EVENT = 'pokei-api-key-change';

function subscribeApiKey(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(API_KEY_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(API_KEY_EVENT, callback);
  };
}

function getApiKeySnapshot(): string {
  return localStorage.getItem(API_KEY_STORAGE) || '';
}

function getApiKeyServerSnapshot(): string {
  return '';
}

const BENTO_SUGGESTIONS = [
  {
    tag: ':DEX_PROFILE',
    accent: '#6366f1',
    title: 'Analyze Garchomp',
    prompt: 'Tell me about Garchomp',
  },
  {
    tag: ':HEAD_TO_HEAD',
    accent: '#8b5cf6',
    title: 'Dragapult vs Hydreigon',
    prompt: 'Compare Dragapult vs Hydreigon',
  },
  {
    tag: ':WEATHER_CORE',
    accent: '#38bdf8',
    title: 'Build a Rain Core',
    prompt: 'Build a Rain team around Pelipper and add Pelipper to my team',
  },
  {
    tag: ':TEAM_SYNERGY',
    accent: '#f97316',
    title: 'Partners for Charizard',
    prompt: 'What are good teammates for Charizard?',
  },
];

const QUICK_PRESETS = [
  {
    label: 'Gen 9 Balance',
    accent: '#34d399',
    members: ['garchomp', 'rotom-wash', 'scizor', 'volcarona', 'gholdengo', 'ting-lu'],
  },
  {
    label: 'Rain Offense',
    accent: '#38bdf8',
    members: ['pelipper', 'barraskewda', 'archaludon', 'amoonguss', 'tornadus-incarnate', 'overqwil'],
  },
  {
    label: 'Dragon · Steel · Fairy',
    accent: '#fb7185',
    members: ['dragapult', 'kingambit', 'gardevoir', 'corviknight', 'landorus-therian', 'primarina'],
  },
];

export function PokeIChat() {
  const {
    slots,
    format,
    addPokemon,
    clearTeam,
    openQuickSearch,
    queuedChatPrompt,
    queueChatPrompt,
  } = useTeamStore();

  const apiKey = useSyncExternalStore(
    subscribeApiKey,
    getApiKeySnapshot,
    getApiKeyServerSnapshot
  );

  const [input, setInput] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [loadingPreset, setLoadingPreset] = useState<string | null>(null);
  const processedToolCalls = useRef<Set<string>>(new Set());
  const bottomRef = useRef<HTMLDivElement>(null);

  const saveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = keyInput.trim();
    localStorage.setItem(API_KEY_STORAGE, trimmed);
    window.dispatchEvent(new Event(API_KEY_EVENT));
    setShowKeyModal(false);
  };

  const teamMembers = slots.filter((s) => s.pokemon !== null);
  const teamContext = teamMembers
    .map((s) => `${s.pokemon!.name} (${s.pokemon!.types.join('/')})`)
    .join(', ');

  // Type-reactive Aurora colors from active party
  const auroraColors =
    teamMembers.length > 0
      ? teamMembers.slice(0, 3).map((s) => TYPE_HEX[s.pokemon!.types[0] || 'fire'])
      : ['#ef4444', '#6366f1', '#38bdf8'];

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/chat',
      }),
    []
  );

  const { messages, sendMessage, status, error } = useChat({
    transport,
  });

  const isLoading = status === 'submitted' || status === 'streaming';

  const sendWithContext = useCallback(
    (text: string) => {
      sendMessage(
        { text },
        {
          headers: apiKey ? { 'x-gemini-api-key': apiKey } : undefined,
          body: {
            teamContext: `Format: ${format}. Team: ${teamContext || 'Empty'}`,
          },
        }
      );
    },
    [sendMessage, apiKey, format, teamContext]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Execute queued prompts triggered from TeamBuilderPanel Threat Alerts when key is active
  useEffect(() => {
    if (!queuedChatPrompt || isLoading || !apiKey) return;
    const prompt = queuedChatPrompt;
    queueChatPrompt(null);
    sendWithContext(prompt);
  }, [queuedChatPrompt, queueChatPrompt, isLoading, apiKey, sendWithContext]);

  // Sync add_to_team tool results to Zustand store once per toolCallId
  useEffect(() => {
    for (const msg of messages) {
      for (const part of msg.parts || []) {
        if (
          part.type === 'tool-add_to_team' &&
          part.state === 'output-available' &&
          !processedToolCalls.current.has(part.toolCallId)
        ) {
          processedToolCalls.current.add(part.toolCallId);
          const output = part.output as { pokemon?: PokemonData } | undefined;
          if (output?.pokemon) {
            addPokemon(output.pokemon);
          }
        }
      }
    }
  }, [messages, addPokemon]);

  const handleLoadPreset = async (label: string, members: string[]) => {
    setLoadingPreset(label);
    try {
      const results = await Promise.all(
        members.map(async (name) => {
          const res = await fetch(`/api/pokemon?q=${encodeURIComponent(name)}`);
          if (!res.ok) return null;
          const data = (await res.json()) as { pokemon?: PokemonData };
          return data.pokemon ?? null;
        })
      );
      const valid = results.filter((p): p is PokemonData => p !== null);
      if (valid.length > 0) {
        clearTeam();
        valid.forEach((p, idx) => addPokemon(p, idx));
      }
    } finally {
      setLoadingPreset(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    sendWithContext(input);
    setInput('');
  };

  const isInTeam = (pokemonId: number) =>
    slots.some((s) => s.pokemon && s.pokemon.id === pokemonId);

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-zinc-950">
      {/* Type-reactive Aurora curtain */}
      <AuroraBackdrop colors={auroraColors} />

      {/* Top Telemetry / API Key Bar */}
      <div className="relative z-10 flex items-center justify-between border-b border-zinc-800/80 bg-zinc-950/80 px-4 py-2 text-xs backdrop-blur-md">
        <div className="flex items-center gap-3">
          <span className="hidden font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-500 sm:inline">
            :POKÉDEX_AI
          </span>
          {apiKey ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <Check className="h-3.5 w-3.5" /> Gemini Key Active
            </span>
          ) : (
            <span className="text-amber-400">
              Add Gemini API key for AI chat (or use{' '}
              <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1 font-mono text-[10px] text-zinc-300">
                ⌘K
              </kbd>{' '}
              &amp; presets)
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openQuickSearch(null)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/90 px-2.5 py-1 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:bg-zinc-800"
          >
            <Search className="h-3.5 w-3.5 text-red-400" />
            <span className="hidden sm:inline">Quick Dex</span>
            <kbd className="rounded border border-zinc-700 bg-zinc-950 px-1 font-mono text-[10px] text-zinc-400">
              ⌘K
            </kbd>
          </button>
          <button
            type="button"
            onClick={() => {
              setKeyInput(apiKey);
              setShowKeyModal((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/90 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {apiKey ? 'Key' : 'Add Key'}
          </button>
        </div>
      </div>

      {showKeyModal && (
        <form
          onSubmit={saveApiKey}
          className="relative z-10 flex flex-wrap items-center gap-2 border-b border-zinc-800 bg-zinc-900/80 px-4 py-2.5 backdrop-blur-md"
        >
          <input
            type="password"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="Paste your Gemini API key (AIza...)"
            className="min-w-[220px] flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-red-500/50 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500"
          >
            Save Key
          </button>
        </form>
      )}

      {/* Queued prompt banner when no API key is set yet */}
      {queuedChatPrompt && !apiKey && (
        <div className="relative z-10 flex items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
          <span className="truncate">
            Add your Gemini API key to run coach query:{' '}
            <span className="font-mono text-amber-100">&ldquo;{queuedChatPrompt}&rdquo;</span>
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowKeyModal(true)}
              className="rounded border border-amber-400/40 bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] hover:bg-amber-500/30"
            >
              Add Key
            </button>
            <button
              type="button"
              onClick={() => queueChatPrompt(null)}
              className="text-amber-300 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="relative z-10 border-b border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-300">
          {error.message || 'Failed to reach PokéI. Check your Gemini API key.'}
        </div>
      )}

      {/* Messages */}
      <div className="relative z-10 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
        {messages.length === 0 && (
          <div className="mx-auto flex max-w-2xl flex-col items-center justify-center py-8 text-center">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/80 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              <DecryptedText text="ROTOM_DEX_V2 // ONLINE" />
            </div>

            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-red-500/35 bg-red-500/10 text-red-400 shadow-[0_0_30px_rgba(239,68,68,0.2)]">
              <Sparkles className="h-7 w-7" />
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-zinc-100">
              Welcome to <span className="text-red-500">PokéI</span>
            </h1>
            <p className="mt-2 max-w-md text-sm text-zinc-400">
              AI Pokédex + Tactical Team Planner. Inspect holo stat cards, flip for 9×2 type matchups, or load a preset squad to test live defensive synergy.
            </p>

            {/* MagicBento Spotlight Starter Grid */}
            <div className="mt-6 grid w-full gap-2.5 sm:grid-cols-2">
              {BENTO_SUGGESTIONS.map((item) => (
                <SpotlightCard
                  key={item.prompt}
                  accentColor={item.accent}
                  className="rounded-xl border border-zinc-800/90 bg-zinc-900/60 transition-colors hover:border-zinc-700"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (!apiKey) {
                        setInput(item.prompt);
                        setShowKeyModal(true);
                        return;
                      }
                      sendWithContext(item.prompt);
                    }}
                    className="flex w-full flex-col items-start p-3.5 text-left"
                  >
                    <span
                      className="font-mono text-[10px] font-semibold uppercase tracking-widest"
                      style={{ color: item.accent }}
                    >
                      {item.tag}
                    </span>
                    <span className="mt-1 text-xs font-semibold text-zinc-100">
                      {item.title}
                    </span>
                    <span className="mt-0.5 line-clamp-1 text-[11px] text-zinc-400">
                      {item.prompt}
                    </span>
                  </button>
                </SpotlightCard>
              ))}
            </div>

            {/* Instant 6-Pokemon Preset Squads (Zero API key required) */}
            <div className="mt-6 w-full rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-3">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                  :Instant_Preset_Squads
                </span>
                <span className="font-mono text-[10px] text-zinc-500">No key needed</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {QUICK_PRESETS.map((preset) => (
                  <ClickSpark key={preset.label} color={preset.accent}>
                    <button
                      type="button"
                      disabled={loadingPreset !== null}
                      onClick={() => handleLoadPreset(preset.label, preset.members)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950/90 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-900 disabled:opacity-50"
                    >
                      {loadingPreset === preset.label ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-red-400" />
                      ) : (
                        <Zap className="h-3.5 w-3.5" style={{ color: preset.accent }} />
                      )}
                      {preset.label}
                    </button>
                  </ClickSpark>
                ))}
              </div>
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`mx-auto flex max-w-3xl gap-3 ${
              msg.role === 'user' ? 'justify-end' : 'justify-start'
            }`}
          >
            {msg.role !== 'user' && (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-red-500/30 bg-red-500/10 text-red-400">
                <Bot className="h-4 w-4" />
              </div>
            )}

            <div
              className={`max-w-[88%] space-y-3 ${
                msg.role === 'user'
                  ? 'rounded-2xl bg-red-600 px-4 py-2.5 text-sm text-white shadow-md'
                  : 'flex-1 text-sm text-zinc-200'
              }`}
            >
              {(msg.parts || []).map((part, idx) => {
                if (part.type === 'text') {
                  return (
                    <div key={idx} className="whitespace-pre-wrap leading-relaxed">
                      {part.text}
                    </div>
                  );
                }

                if (part.type === 'tool-lookup_pokemon' || part.type === 'tool-add_to_team') {
                  if (part.state !== 'output-available') {
                    return (
                      <div
                        key={idx}
                        className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-2.5 font-mono text-xs"
                      >
                        <ShinyText>Scanning Pokédex &amp; computing base stats...</ShinyText>
                      </div>
                    );
                  }
                  const out = part.output as { pokemon?: PokemonData };
                  if (!out?.pokemon) return null;
                  return (
                    <PokemonCard
                      key={idx}
                      pokemon={out.pokemon}
                      inTeam={isInTeam(out.pokemon.id)}
                      onAddToTeam={(p) => addPokemon(p)}
                    />
                  );
                }

                if (part.type === 'tool-compare_pokemon') {
                  if (part.state !== 'output-available') {
                    return (
                      <div
                        key={idx}
                        className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-2.5 font-mono text-xs"
                      >
                        <ShinyText>Running head-to-head matchup comparison...</ShinyText>
                      </div>
                    );
                  }
                  const out = part.output as { pokemonA?: PokemonData; pokemonB?: PokemonData };
                  return (
                    <div key={idx} className="grid gap-3 md:grid-cols-2">
                      {out.pokemonA && (
                        <PokemonCard
                          pokemon={out.pokemonA}
                          compact
                          inTeam={isInTeam(out.pokemonA.id)}
                          onAddToTeam={(p) => addPokemon(p)}
                        />
                      )}
                      {out.pokemonB && (
                        <PokemonCard
                          pokemon={out.pokemonB}
                          compact
                          inTeam={isInTeam(out.pokemonB.id)}
                          onAddToTeam={(p) => addPokemon(p)}
                        />
                      )}
                    </div>
                  );
                }

                return null;
              })}
            </div>

            {msg.role === 'user' && (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-300">
                <User className="h-4 w-4" />
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="mx-auto flex max-w-3xl items-center gap-2 pl-11 font-mono text-xs">
            <ShinyText>PokéI is thinking...</ShinyText>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Fused Arcade Composer Bar */}
      <form
        onSubmit={handleSubmit}
        className="relative z-10 border-t border-zinc-800/90 bg-zinc-950/90 p-3.5 backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-3xl items-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/90 p-1.5 pl-3.5 shadow-lg focus-within:border-red-500/50">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask PokéI about stats, lore, counters, or team synergy..."
            className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <span className="hidden items-center gap-1 font-mono text-[10px] text-zinc-500 sm:inline-flex">
            <kbd className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-zinc-400">
              Enter
            </kbd>
          </span>
          <ClickSpark color="#ef4444">
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border-b-2 border-red-800 bg-red-600 px-3.5 font-mono text-xs font-semibold text-white transition-all hover:bg-red-500 active:translate-y-0.5 active:border-b-0 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </ClickSpark>
        </div>
      </form>
    </div>
  );
}
