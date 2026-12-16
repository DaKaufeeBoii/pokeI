'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { PokemonData, PokemonType, TeamSlot } from '@/lib/types';

const createEmptySlots = (): TeamSlot[] =>
  Array.from({ length: 6 }, (_, i) => ({
    slotIndex: i,
    pokemon: null,
    ability: '',
    item: '',
    teraType: '',
    moves: [],
  }));

interface TeamState {
  slots: TeamSlot[];
  format: string;
  quickSearchOpen: boolean;
  quickSearchTargetSlot: number | null;
  queuedChatPrompt: string | null;
  setFormat: (format: string) => void;
  openQuickSearch: (slotIndex?: number | null) => void;
  closeQuickSearch: () => void;
  queueChatPrompt: (prompt: string | null) => void;
  addPokemon: (
    pokemon: PokemonData,
    slotIndex?: number,
    overrides?: { ability?: string; item?: string; teraType?: PokemonType | ''; moves?: string[] }
  ) => { added: boolean; slotIndex: number };
  removePokemon: (slotIndex: number) => void;
  updateSlot: (slotIndex: number, patch: Partial<TeamSlot>) => void;
  clearTeam: () => void;
  exportShowdown: () => string;
}

export const useTeamStore = create<TeamState>()(
  persist(
    (set, get) => ({
      slots: createEmptySlots(),
      format: 'Scarlet / Violet (Gen 9)',
      quickSearchOpen: false,
      quickSearchTargetSlot: null,
      queuedChatPrompt: null,

      setFormat: (format) => set({ format }),

      openQuickSearch: (slotIndex = null) =>
        set({ quickSearchOpen: true, quickSearchTargetSlot: slotIndex }),

      closeQuickSearch: () =>
        set({ quickSearchOpen: false, quickSearchTargetSlot: null }),

      queueChatPrompt: (prompt) => set({ queuedChatPrompt: prompt }),

      addPokemon: (pokemon, slotIndex, overrides) => {
        const current = [...get().slots];
        const targetIndex =
          typeof slotIndex === 'number' && slotIndex >= 0 && slotIndex < 6
            ? slotIndex
            : current.findIndex((s) => s.pokemon === null);

        if (targetIndex === -1) {
          return { added: false, slotIndex: -1 };
        }

        current[targetIndex] = {
          slotIndex: targetIndex,
          pokemon,
          ability: overrides?.ability || pokemon.abilities[0]?.name || '',
          item: overrides?.item || '',
          teraType: overrides?.teraType || pokemon.types[0] || '',
          moves:
            overrides?.moves && overrides.moves.length > 0
              ? overrides.moves.slice(0, 4)
              : pokemon.moves.slice(0, 4).map((m) => m.name),
        };

        set({ slots: current });
        return { added: true, slotIndex: targetIndex };
      },

      removePokemon: (slotIndex) => {
        const current = [...get().slots];
        if (current[slotIndex]) {
          current[slotIndex] = {
            slotIndex,
            pokemon: null,
            ability: '',
            item: '',
            teraType: '',
            moves: [],
          };
          set({ slots: current });
        }
      },

      updateSlot: (slotIndex, patch) => {
        const current = [...get().slots];
        if (current[slotIndex]) {
          current[slotIndex] = { ...current[slotIndex], ...patch };
          set({ slots: current });
        }
      },

      clearTeam: () => set({ slots: createEmptySlots() }),

      exportShowdown: () => {
        const { slots } = get();
        return slots
          .filter((s) => s.pokemon !== null)
          .map((s) => {
            const p = s.pokemon!;
            const name = p.name
              .split('-')
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
              .join('-');
            const lines = [s.item ? `${name} @ ${s.item}` : name];
            if (s.ability) lines.push(`Ability: ${s.ability.replace(/-/g, ' ')}`);
            if (s.teraType) lines.push(`Tera Type: ${s.teraType}`);
            s.moves.forEach((m) => {
              if (m) lines.push(`- ${m.replace(/-/g, ' ')}`);
            });
            return lines.join('\n');
          })
          .join('\n\n');
      },
    }),
    {
      name: 'pokei-team-storage',
      partialize: (state) => ({
        slots: state.slots,
        format: state.format,
      }),
    }
  )
);
