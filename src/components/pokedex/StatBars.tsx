'use client';

import { PokemonStat } from '@/lib/types';

interface StatBarsProps {
  stats: PokemonStat[];
  bst: number;
}

function getStatColor(val: number): string {
  if (val >= 120) return 'bg-cyan-400';
  if (val >= 95) return 'bg-emerald-400';
  if (val >= 70) return 'bg-amber-400';
  if (val >= 50) return 'bg-orange-400';
  return 'bg-rose-500';
}

export function StatBars({ stats, bst }: StatBarsProps) {
  return (
    <div className="space-y-1.5">
      {stats.map((stat) => {
        const pct = Math.min(100, Math.round((stat.base / 180) * 100));
        return (
          <div key={stat.name} className="flex items-center gap-2 text-xs">
            <span className="w-8 font-mono text-zinc-400">{stat.label}</span>
            <span className="w-8 text-right font-mono font-semibold text-zinc-200">{stat.base}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-800">
              <div
                className={`h-full rounded-full transition-all duration-500 ${getStatColor(stat.base)}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
      <div className="flex items-center justify-between border-t border-zinc-800 pt-1.5 text-xs">
        <span className="font-medium text-zinc-400">Base Stat Total</span>
        <span className="font-mono font-bold text-zinc-100">{bst}</span>
      </div>
    </div>
  );
}
