import type { PvEAugmentTier } from '../../../domain/models/pve';

export type TowerRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface TowerRarityToken {
  id: TowerRarity;
  label: string;
  border: string;
  bg: string;
  text: string;
  glow: string;
  badge: string;
}

export const TOWER_RARITY_TOKENS: Record<TowerRarity, TowerRarityToken> = {
  common: {
    id: 'common',
    label: 'Comum',
    border: 'border-slate-500/45',
    bg: 'bg-slate-900/65',
    text: 'text-slate-200',
    glow: '',
    badge: 'bg-slate-700/70 text-slate-200 border-slate-500/50',
  },
  rare: {
    id: 'rare',
    label: 'Raro',
    border: 'border-sky-400/60',
    bg: 'bg-sky-950/40',
    text: 'text-sky-200',
    glow: 'shadow-[0_0_18px_rgba(56,200,232,0.16)]',
    badge: 'bg-sky-500/20 text-sky-200 border-sky-400/55',
  },
  epic: {
    id: 'epic',
    label: 'Épico',
    border: 'border-amber-400/65',
    bg: 'bg-amber-950/35',
    text: 'text-amber-200',
    glow: 'shadow-[0_0_20px_rgba(251,191,36,0.2)]',
    badge: 'bg-amber-500/20 text-amber-200 border-amber-400/60',
  },
  legendary: {
    id: 'legendary',
    label: 'Prismático',
    border: 'border-fuchsia-400/75',
    bg: 'bg-fuchsia-950/35',
    text: 'text-fuchsia-200',
    glow: 'shadow-[0_0_24px_rgba(232,121,249,0.24)]',
    badge: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/65',
  },
};

export function rarityFromAugmentTier(tier: PvEAugmentTier): TowerRarity {
  if (tier === 'prismatic') return 'legendary';
  if (tier === 'gold') return 'epic';
  return 'rare';
}

export type TowerSymbolId =
  | 'combat'
  | 'elite'
  | 'boss'
  | 'workshop'
  | 'event'
  | 'items'
  | 'moves'
  | 'abilities';

export interface TowerSymbolMeta {
  id: TowerSymbolId;
  shortLabel: string;
  hint: string;
  accentClass: string;
  dotClass: string;
}

/**
 * Vocabulário visual único da Torre:
 * cada símbolo tem 1 rótulo curto e 1 significado fixo (descrição longa só em tooltip).
 */
export const TOWER_SYMBOLS: Record<TowerSymbolId, TowerSymbolMeta> = {
  combat: {
    id: 'combat',
    shortLabel: 'Batalha',
    hint: 'Combate padrão do andar',
    accentClass: 'text-[#38C8E8] border-[#38C8E8]/45 bg-[#38C8E8]/10',
    dotClass: 'bg-[#38C8E8]',
  },
  elite: {
    id: 'elite',
    shortLabel: 'Elite',
    hint: 'Inimigo mais forte com bônus de moedas',
    accentClass: 'text-orange-300 border-orange-400/50 bg-orange-500/12',
    dotClass: 'bg-orange-400',
  },
  boss: {
    id: 'boss',
    shortLabel: 'Chefe',
    hint: 'Marco da Torre (andares 5, 10 e 15)',
    accentClass: 'text-red-300 border-red-400/55 bg-red-500/15',
    dotClass: 'bg-red-400',
  },
  workshop: {
    id: 'workshop',
    shortLabel: 'Oficina',
    hint: 'Sala segura para evoluir e ajustar a equipe',
    accentClass: 'text-emerald-300 border-emerald-400/50 bg-emerald-500/12',
    dotClass: 'bg-emerald-400',
  },
  event: {
    id: 'event',
    shortLabel: 'Evento',
    hint: 'Escolha especial de risco e recompensa',
    accentClass: 'text-violet-300 border-violet-400/50 bg-violet-500/12',
    dotClass: 'bg-violet-400',
  },
  items: {
    id: 'items',
    shortLabel: 'Itens',
    hint: 'Rota com 1 item grátis na loja',
    accentClass: 'text-amber-300 border-amber-400/50 bg-amber-500/12',
    dotClass: 'bg-amber-400',
  },
  moves: {
    id: 'moves',
    shortLabel: 'Golpes',
    hint: 'Rota com 1 golpe grátis no Dojo',
    accentClass: 'text-sky-300 border-sky-400/50 bg-sky-500/12',
    dotClass: 'bg-sky-400',
  },
  abilities: {
    id: 'abilities',
    shortLabel: 'Habilidade',
    hint: 'Rota com 1 troca de habilidade grátis',
    accentClass: 'text-fuchsia-300 border-fuchsia-400/50 bg-fuchsia-500/12',
    dotClass: 'bg-fuchsia-400',
  },
};

export const MAP_LEGEND_ORDER: TowerSymbolId[] = [
  'items',
  'moves',
  'abilities',
  'workshop',
  'event',
  'elite',
  'boss',
];
