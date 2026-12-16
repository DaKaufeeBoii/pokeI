'use client';

import { TYPE_COLORS } from '@/lib/type-chart';
import { PokemonType } from '@/lib/types';

interface TypeBadgeProps {
  type: PokemonType;
  size?: 'sm' | 'md';
}

export function TypeBadge({ type, size = 'md' }: TypeBadgeProps) {
  const colors = TYPE_COLORS[type] || TYPE_COLORS.normal;
  const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center rounded-full border font-semibold uppercase tracking-wider ${colors.bg} ${colors.text} ${colors.border} ${sizeClass}`}
    >
      {type}
    </span>
  );
}
