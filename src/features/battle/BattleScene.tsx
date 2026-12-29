import React, { useEffect, useState } from 'react';
import {
  BattleHitFeedback,
  BattleMon,
  BattleRosterSlot,
  BattleSlotId,
  BattleState,
} from '../../domain/battle/showdownProtocol';
import { getBattleSprite } from '../../domain/battle/battleSprites';

export type BattleArenaTheme = 'meadow' | 'tower' | 'stadium' | 'volcano' | 'glacier';

const THEME_STYLES: Record<
  BattleArenaTheme,
  {
    sky: string;
    horizon: string;
    ground: string;
    pad: string;
    padRing: string;
    accentGlow: string;
  }
> = {
  meadow: {
    sky: 'from-[#1B4965] via-[#4EA8DE] to-[#A9DEF9]',
    horizon: 'from-emerald-300/35 to-transparent',
    ground: 'from-[#38A169] via-[#2F855A] to-[#1C4532]',
    pad: 'bg-[#22543D]/70',
    padRing: 'border-emerald-200/45',
    accentGlow: 'bg-sky-200/20',
  },
  tower: {
    sky: 'from-[#0B1021] via-[#1B2A4A] to-[#274060]',
    horizon: 'from-cyan-400/25 to-transparent',
    ground: 'from-[#1E293B] via-[#172033] to-[#0B1120]',
    pad: 'bg-cyan-950/75',
    padRing: 'border-cyan-300/45',
    accentGlow: 'bg-cyan-400/15',
  },
  stadium: {
    sky: 'from-[#111827] via-[#1E3A5F] to-[#3B82F6]',
    horizon: 'from-amber-300/25 to-transparent',
    ground: 'from-[#1F6F50] via-[#165B40] to-[#0D3B2A]',
    pad: 'bg-[#0F4C36]/75',
    padRing: 'border-white/40',
    accentGlow: 'bg-amber-200/20',
  },
  volcano: {
    sky: 'from-[#1C0B0B] via-[#4A1515] to-[#9A3412]',
    horizon: 'from-orange-400/30 to-transparent',
    ground: 'from-[#44251B] via-[#2E1812] to-[#1A0D0A]',
    pad: 'bg-[#3B1D14]/80',
    padRing: 'border-orange-300/45',
    accentGlow: 'bg-orange-500/20',
  },
  glacier: {
    sky: 'from-[#0F172A] via-[#1E3A5F] to-[#7DD3FC]',
    horizon: 'from-cyan-100/35 to-transparent',
    ground: 'from-[#BAE6FD] via-[#7DD3FC] to-[#0284C7]',
    pad: 'bg-[#0369A1]/45',
    padRing: 'border-white/65',
    accentGlow: 'bg-white/25',
  },
};

export function pickArenaThemeForFloor(floorNumber?: number | null): BattleArenaTheme {
  if (!floorNumber || floorNumber <= 0) return 'stadium';
  if (floorNumber >= 13) return 'volcano';
  if (floorNumber >= 10) return 'tower';
  if (floorNumber >= 7) return 'glacier';
  if (floorNumber >= 4) return 'stadium';
  return 'meadow';
}

const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  par: { label: 'PAR', cls: 'bg-amber-400 text-[#1A1300]' },
  brn: { label: 'QUE', cls: 'bg-orange-500 text-white' },
  psn: { label: 'ENV', cls: 'bg-purple-500 text-white' },
  tox: { label: 'ENV+', cls: 'bg-fuchsia-600 text-white' },
  slp: { label: 'SONO', cls: 'bg-slate-500 text-white' },
  frz: { label: 'GEL', cls: 'bg-cyan-300 text-[#042331]' },
};

const STAT_LABEL: Record<string, string> = {
  atk: 'Atq',
  def: 'Def',
  spa: 'AtE',
  spd: 'DfE',
  spe: 'Vel',
  accuracy: 'Pre',
  evasion: 'Eva',
};

const WEATHER_META: Record<string, { icon: string; label: string }> = {
  RainDance: { icon: '🌧️', label: 'Chuva' },
  PrimordialSea: { icon: '🌧️', label: 'Chuva Intensa' },
  SunnyDay: { icon: '☀️', label: 'Sol Forte' },
  DesolateLand: { icon: '☀️', label: 'Sol Escaldante' },
  Sandstorm: { icon: '🏜️', label: 'Tempestade de Areia' },
  Hail: { icon: '❄️', label: 'Granizo' },
  Snow: { icon: '❄️', label: 'Neve' },
  DeltaStream: { icon: '🌪️', label: 'Vento Forte' },
};

const TERRAIN_LABEL: Record<string, string> = {
  'Electric Terrain': 'Campo Elétrico',
  'Grassy Terrain': 'Campo Gramado',
  'Misty Terrain': 'Campo Místico',
  'Psychic Terrain': 'Campo Psíquico',
};

const hpColor = (pct: number) =>
  pct > 50 ? 'bg-emerald-400' : pct > 20 ? 'bg-amber-400' : 'bg-red-500';

const MonSprite: React.FC<{
  mon: BattleMon;
  side: 'front' | 'back';
  hitFlash?: boolean;
  healFlash?: boolean;
}> = ({ mon, side, hitFlash, healFlash }) => {
  const sources = getBattleSprite(mon.species, side, mon.shiny);
  const [src, setSrc] = useState(sources.primary);

  useEffect(() => {
    setSrc(sources.primary);
  }, [sources.primary]);

  return (
    <img
      src={src}
      alt={mon.species}
      onError={() => {
        if (src !== sources.fallback) setSrc(sources.fallback);
      }}
      className={`max-h-full max-w-full object-contain select-none pointer-events-none drop-shadow-[0_10px_8px_rgba(0,0,0,0.5)] transition-all duration-300 motion-reduce:transition-none ${
        mon.fainted ? 'opacity-0 translate-y-6 scale-90' : 'opacity-100 scale-100'
      } ${hitFlash ? 'brightness-150 -translate-x-1 motion-reduce:translate-x-0' : ''} ${
        healFlash ? 'drop-shadow-[0_0_16px_rgba(52,211,153,0.9)]' : ''
      }`}
    />
  );
};

const RosterBalls: React.FC<{ roster: BattleRosterSlot[]; align: 'left' | 'right' }> = ({
  roster,
  align,
}) => {
  if (roster.length === 0) return null;
  return (
    <div
      className={`flex items-center gap-1 ${align === 'right' ? 'justify-end' : 'justify-start'}`}
      aria-label="Status da equipe"
    >
      {roster.map((slot, idx) => (
        <span
          key={`${slot.species}-${idx}`}
          title={`${slot.species} · ${slot.fainted ? 'Derrotado' : `${slot.hpPercent}% PS`}`}
          className={`inline-block w-2.5 h-2.5 rounded-full border ${
            slot.fainted
              ? 'bg-slate-700/80 border-slate-500/70 opacity-55'
              : slot.status
                ? 'bg-amber-400 border-amber-200'
                : 'bg-emerald-400 border-emerald-200'
          }`}
        />
      ))}
    </div>
  );
};

const StatusPlate: React.FC<{
  mon: BattleMon;
  compact?: boolean;
}> = ({ mon, compact = false }) => {
  const activeBoosts = Object.entries(mon.boosts).filter(([, v]) => v !== 0);
  const statusInfo = mon.status ? STATUS_STYLE[mon.status] : null;

  return (
    <div
      data-testid="battle-plate"
      className={`${
        compact ? 'w-36 sm:w-44 px-2.5 py-1.5' : 'w-44 sm:w-56 px-3 py-2'
      } rounded-lg border border-white/25 bg-[#0A0F18]/80 backdrop-blur-md text-white shadow-[0_8px_20px_rgba(0,0,0,0.45)]`}
    >
      <div className="flex items-center justify-between gap-1.5 text-xs font-bold leading-tight">
        <span className="truncate">{mon.name}</span>
        <span className="font-mono text-[11px] text-white/75 shrink-0">Nv{mon.level}</span>
      </div>

      <div
        className="mt-1.5 h-2 rounded-full bg-white/15 overflow-hidden border border-white/10"
        role="progressbar"
        aria-label={`PS de ${mon.name}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={mon.hpPercent}
      >
        <div
          className={`h-full rounded-full transition-all duration-500 motion-reduce:transition-none ${hpColor(mon.hpPercent)}`}
          style={{ width: `${mon.hpPercent}%` }}
        />
      </div>

      <div className="mt-1 flex items-center justify-between gap-1 text-[10px] font-mono tabular-nums">
        <span className="text-white/90 font-semibold">{mon.hpPercent}%</span>
        <div className="flex items-center gap-1 flex-wrap justify-end">
          {mon.teraType && (
            <span className="rounded bg-cyan-400/25 border border-cyan-300/60 px-1 py-0.2 text-cyan-200 font-bold">
              Tera {mon.teraType}
            </span>
          )}
          {statusInfo && (
            <span className={`rounded px-1.5 py-0.2 font-bold ${statusInfo.cls}`}>
              {statusInfo.label}
            </span>
          )}
        </div>
      </div>

      {activeBoosts.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {activeBoosts.slice(0, 4).map(([stat, val]) => (
            <span
              key={stat}
              className={`rounded px-1 text-[9px] font-mono font-bold ${
                val > 0
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                  : 'bg-red-500/25 text-red-200 border border-red-400/40'
              }`}
            >
              {val > 0 ? `+${val}` : val} {STAT_LABEL[stat] ?? stat}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

interface BattleSceneProps {
  state: BattleState;
  /** Lado do jogador (aparece de costas, embaixo). */
  viewer?: 'p1' | 'p2';
  theme?: BattleArenaTheme;
}

/** Cenário 2D HD de batalha: fundo temático em camadas + sprites animados + placas de PS + narração. */
export const BattleScene: React.FC<BattleSceneProps> = ({
  state,
  viewer = 'p1',
  theme = 'tower',
}) => {
  const palette = THEME_STYLES[theme];
  const foeSide = viewer === 'p1' ? 'p2' : 'p1';
  const isDoubles =
    state.gametype === 'doubles' ||
    Boolean(state.sides.p1.active.b || state.sides.p2.active.b);

  const mySlots: Array<{ slot: BattleSlotId; mon: BattleMon }> = (['a', 'b'] as BattleSlotId[])
    .map((slot) => ({ slot, mon: state.sides[viewer].active[slot] }))
    .filter((entry): entry is { slot: BattleSlotId; mon: BattleMon } => Boolean(entry.mon));

  const foeSlots: Array<{ slot: BattleSlotId; mon: BattleMon }> = (['a', 'b'] as BattleSlotId[])
    .map((slot) => ({ slot, mon: state.sides[foeSide].active[slot] }))
    .filter((entry): entry is { slot: BattleSlotId; mon: BattleMon } => Boolean(entry.mon));

  const [visibleFeedback, setVisibleFeedback] = useState<BattleHitFeedback | null>(null);

  useEffect(() => {
    if (!state.lastFeedback) return;
    setVisibleFeedback(state.lastFeedback);
    const timer = window.setTimeout(() => setVisibleFeedback(null), 900);
    return () => window.clearTimeout(timer);
  }, [state.lastFeedback?.id]);

  const weatherMeta = state.weather ? WEATHER_META[state.weather] : null;
  const terrainLabel = state.terrain ? TERRAIN_LABEL[state.terrain] ?? state.terrain : null;
  const lastLines = state.log.slice(-2);

  return (
    <div
      data-testid="battle-scene"
      className={`relative w-full aspect-[16/9] min-h-[280px] sm:min-h-[340px] max-h-[520px] overflow-hidden rounded-xl border border-[#28313C] bg-gradient-to-b ${palette.sky} shadow-[0_16px_40px_rgba(0,0,0,0.5)]`}
    >
      {/* Brilho atmosférico + linhas arquitetônicas sutis */}
      <div
        className={`absolute -top-16 left-1/2 -translate-x-1/2 w-[70%] h-44 rounded-full blur-3xl ${palette.accentGlow} pointer-events-none`}
      />
      <div
        className={`absolute inset-x-0 bottom-[44%] h-16 bg-gradient-to-t ${palette.horizon} pointer-events-none`}
      />

      {/* Solo com perspectiva 2D HD */}
      <div
        className={`absolute inset-x-0 bottom-0 h-[47%] bg-gradient-to-b ${palette.ground} border-t border-white/15`}
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 800 220"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-[47%] w-full opacity-20 pointer-events-none"
      >
        <line x1="0" y1="60" x2="800" y2="60" stroke="white" strokeWidth="1" />
        <line x1="400" y1="0" x2="120" y2="220" stroke="white" strokeWidth="1" />
        <line x1="400" y1="0" x2="680" y2="220" stroke="white" strokeWidth="1" />
        <circle cx="400" cy="70" r="90" fill="none" stroke="white" strokeWidth="1.5" />
      </svg>

      {/* Plataformas dos Pokémon */}
      <div
        className={`absolute right-[8%] top-[43%] h-[11%] w-[42%] rounded-[50%] ${palette.pad} border-2 ${palette.padRing} shadow-[0_8px_24px_rgba(0,0,0,0.35)]`}
      />
      <div
        className={`absolute left-[6%] bottom-[17%] h-[13%] w-[46%] rounded-[50%] ${palette.pad} border-2 ${palette.padRing} shadow-[0_10px_28px_rgba(0,0,0,0.45)]`}
      />

      {/* Barra superior: Turno, Clima, Terreno e Equipes */}
      <div className="absolute inset-x-3 top-2.5 z-10 flex items-start justify-between gap-2 pointer-events-none">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 rounded-full bg-black/55 backdrop-blur px-2.5 py-0.5 text-[11px] font-semibold text-white">
            <span className="truncate max-w-[140px]">
              {state.sides[foeSide].playerName || 'Oponente'}
            </span>
            <RosterBalls roster={state.sides[foeSide].roster} align="left" />
          </div>
          {state.sides[foeSide].sideConditions.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {state.sides[foeSide].sideConditions.map((cond) => (
                <span
                  key={cond}
                  className="rounded bg-black/60 border border-white/20 px-1.5 py-0.5 text-[9px] font-mono text-amber-200"
                >
                  {cond}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-black/65 border border-white/15 px-3 py-0.5 text-xs font-bold text-white tabular-nums">
            Turno {state.turn}
          </span>
          {weatherMeta && (
            <span
              className="rounded-full bg-black/65 border border-white/15 px-2.5 py-0.5 text-xs text-white"
              title={`Clima: ${weatherMeta.label}`}
            >
              {weatherMeta.icon} {weatherMeta.label}
            </span>
          )}
          {terrainLabel && (
            <span className="rounded-full bg-emerald-950/80 border border-emerald-400/40 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
              {terrainLabel}
            </span>
          )}
        </div>
      </div>

      {/* Placas de HP do oponente (topo esquerda) */}
      <div className="absolute left-3 top-12 z-10 flex flex-col gap-1.5">
        {foeSlots.map(({ slot, mon }) => (
          <StatusPlate key={`foe-plate-${slot}`} mon={mon} compact={isDoubles} />
        ))}
      </div>

      {/* Sprites do oponente (topo direita) */}
      {foeSlots.map(({ slot, mon }, idx) => {
        const hit =
          visibleFeedback &&
          visibleFeedback.targetSide === foeSide &&
          visibleFeedback.targetSlot === slot;
        const posClass = isDoubles
          ? idx === 0
            ? 'right-[26%] top-[19%] h-[28%] w-[22%]'
            : 'right-[7%] top-[23%] h-[28%] w-[22%]'
          : 'right-[14%] top-[16%] h-[33%] w-[28%]';
        return (
          <div key={`foe-sprite-${slot}`} className={`absolute ${posClass} flex items-end justify-center z-[5]`}>
            <MonSprite
              mon={mon}
              side="front"
              hitFlash={Boolean(hit && visibleFeedback?.kind !== 'heal')}
              healFlash={Boolean(hit && visibleFeedback?.kind === 'heal')}
            />
          </div>
        );
      })}

      {/* Sprites do jogador (base esquerda) */}
      {mySlots.map(({ slot, mon }, idx) => {
        const hit =
          visibleFeedback &&
          visibleFeedback.targetSide === viewer &&
          visibleFeedback.targetSlot === slot;
        const posClass = isDoubles
          ? idx === 0
            ? 'left-[7%] bottom-[16%] h-[36%] w-[25%]'
            : 'left-[27%] bottom-[19%] h-[34%] w-[24%]'
          : 'left-[11%] bottom-[15%] h-[42%] w-[32%]';
        return (
          <div key={`my-sprite-${slot}`} className={`absolute ${posClass} flex items-end justify-center z-[6]`}>
            <MonSprite
              mon={mon}
              side="back"
              hitFlash={Boolean(hit && visibleFeedback?.kind !== 'heal')}
              healFlash={Boolean(hit && visibleFeedback?.kind === 'heal')}
            />
          </div>
        );
      })}

      {/* Placas de HP do jogador (base direita, acima da narração) */}
      <div className="absolute right-3 bottom-20 z-10 flex flex-col items-end gap-1.5">
        {mySlots.map(({ slot, mon }) => (
          <StatusPlate key={`my-plate-${slot}`} mon={mon} compact={isDoubles} />
        ))}
        <div className="inline-flex items-center gap-2 rounded-full bg-black/55 backdrop-blur px-2.5 py-0.5 text-[11px] font-semibold text-white">
          <RosterBalls roster={state.sides[viewer].roster} align="right" />
          <span className="truncate max-w-[140px]">
            {state.sides[viewer].playerName || 'Você'}
          </span>
        </div>
        {state.sides[viewer].sideConditions.length > 0 && (
          <div className="flex flex-wrap gap-1 justify-end">
            {state.sides[viewer].sideConditions.map((cond) => (
              <span
                key={cond}
                className="rounded bg-black/60 border border-white/20 px-1.5 py-0.5 text-[9px] font-mono text-cyan-200"
              >
                {cond}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Badge flutuante de impacto (Super efetivo / Crítico / Imune) */}
      {visibleFeedback?.label && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none">
          <span
            className={`inline-block rounded-full px-4 py-1 text-sm font-extrabold tracking-wide shadow-lg border ${
              visibleFeedback.kind === 'super'
                ? 'bg-emerald-500/95 text-[#041C11] border-emerald-200'
                : visibleFeedback.kind === 'crit'
                  ? 'bg-amber-400/95 text-[#221400] border-amber-100'
                  : 'bg-slate-800/95 text-white border-white/30'
            }`}
          >
            {visibleFeedback.label}
          </span>
        </div>
      )}

      {/* Caixa de narração limpa em PT-BR */}
      <div
        className="absolute inset-x-3 bottom-2.5 z-10 rounded-lg border border-white/20 bg-[#080C14]/82 backdrop-blur-md px-3.5 py-2 text-xs sm:text-sm text-white min-h-[3.1rem] flex flex-col justify-center"
        aria-live="polite"
      >
        {state.winner ? (
          <div className="font-bold text-emerald-300">{state.winner} venceu a batalha!</div>
        ) : state.tied ? (
          <div className="font-bold text-amber-300">Empate!</div>
        ) : lastLines.length > 0 ? (
          lastLines.map((line, i) => (
            <div key={i} className={i === lastLines.length - 1 ? 'font-semibold text-white' : 'text-white/65'}>
              {line}
            </div>
          ))
        ) : (
          <div className="text-white/70">Preparando a arena...</div>
        )}
      </div>
    </div>
  );
};
