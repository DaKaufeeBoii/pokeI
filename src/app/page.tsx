'use client';

import { useState } from 'react';
import { Layers, MessageSquare } from 'lucide-react';
import { PokeIChat } from '@/components/chat/PokeIChat';
import { QuickDexModal } from '@/components/pokedex/QuickDexModal';
import { TeamBuilderPanel } from '@/components/team/TeamBuilderPanel';
import { useTeamStore } from '@/store/useTeamStore';

export default function Home() {
  const [mobileTab, setMobileTab] = useState<'chat' | 'team'>('chat');
  const activeCount = useTeamStore((s) => s.slots.filter((slot) => slot.pokemon !== null).length);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      {/* Top Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-800 px-4">
        <div className="flex items-center gap-2">
          <span className="inline-block h-3 w-3 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
          <span className="text-sm font-bold tracking-tight">PokéI</span>
          <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
            Pokédex + AI
          </span>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="flex items-center gap-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab('chat')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
              mobileTab === 'chat' ? 'bg-zinc-800 text-white' : 'text-zinc-400'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('team')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
              mobileTab === 'team' ? 'bg-zinc-800 text-white' : 'text-zinc-400'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Team ({activeCount}/6)
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="flex min-h-0 flex-1">
        <div className={`min-w-0 flex-1 ${mobileTab === 'chat' ? 'block' : 'hidden lg:block'}`}>
          <PokeIChat />
        </div>
        <div className={`w-full shrink-0 lg:w-96 ${mobileTab === 'team' ? 'block' : 'hidden lg:block'}`}>
          <TeamBuilderPanel />
        </div>
      </main>

      <QuickDexModal />
    </div>
  );
}
