import React, { useState } from 'react';
import { BattleMon, BattleState } from '../../domain/battle/showdownProtocol';
import { getBattleSprite } from '../../domain/battle/battleSprites';

const STATUS_LABEL: Record<string, string> = {
  par: 'PAR',
  brn: 'QUE',
  psn: 'ENV',
  tox: 'ENV+',
  slp: 'SONO',
  frz: 'GEL',
};

const WEATHER_ICON: Record<string, string> = {
  RainDance: '🌧️',
  PrimordialSea: '🌧️',
  SunnyDay: '☀️',
  DesolateLand: '☀️',
  Sandstorm: '🏜️',
  Hail: '❄️',
  Snow: '❄️',
  DeltaStream: '🌪️',
};

const hpColor = (pct: number) =>
  pct > 50 ? 'bg-emerald-400' : pct > 20 ? 'bg-amber-400' : 'bg-red-500';

const MonSprite: React.FC<{ mon: BattleMon; side: 'front' | 'back' }> = ({ mon, side }) => {
  const sources = getBattleSprite(mon.species, side, mon.shiny);
  const [src, setSrc] = useState(sources.primary);
  return (
    <img
      key={sources.primary}
      src={src === sources.primary || src === sources.fallback ? src : sources.primary}
      alt={mon.species}
      onError={() => setSrc(sources.fallback)}
      className={`max-h-full object-contain drop-shadow-[0_8px_6px_rgba(0,0,0,0.45)] transition-all duration-500 motion-reduce:transition-none ${
        mon.fainted ? 'opacity-0 translate-y-6' : 'opacity-100'
      }`}
    />
  );
};

const StatusPlate: React.FC<{ mon: BattleMon; align: 'left' | 'right' }> = ({ mon, align }) => (
  <div
    data-testid="battle-plate"
    className={`absolute ${align === 'left' ? 'left-3 top-3' : 'right-3 bottom-24'} w-44 sm:w-56 rounded-lg border border-white/20 bg-black/55 backdrop-blur px-3 py-2 text-white`}
  >
    <div className="flex items-center justify-between gap-2 text-xs font-bold">
      <span className="truncate">{mon.name}</span>
      <span className="font-mono text-white/70">Nv{mon.level}</span>
    </div>
    <div
      className="mt-1 h-2.5 rounded-full bg-white/15 overflow-hidden"
      role="progressbar"
      aria-label={`PS de ${mon.name}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={mon.hpPercent}
    >
      <div
        className={`h-full rounded-full transition-all duration-700 motion-reduce:transition-none ${hpColor(mon.hpPercent)}`}
        style={{ width: `${mon.hpPercent}%` }}
      />
    </div>
    <div className="mt-1 flex items-center justify-between text-[11px] font-mono tabular-nums">
      <span>{mon.hpPercent}%</span>
      {mon.status && (
        <span className="rounded bg-violet-500/80 px-1.5 py-0.5 font-bold">
          {STATUS_LABEL[mon.status] ?? mon.status.toUpperCase()}
        </span>
      )}
    </div>
  </div>
);

interface BattleSceneProps {
  state: BattleState;
  /** Lado do jogador (aparece de costas, embaixo). */
  viewer?: 'p1' | 'p2';
}

/** Cenário 2D de batalha: fundo em camadas + sprites animados + placas de PS + caixa de texto. */
export const BattleScene: React.FC<BattleSceneProps> = ({ state, viewer = 'p1' }) => {
  const foe = viewer === 'p1' ? 'p2' : 'p1';
  const mine = state.sides[viewer].active.a;
  const theirs = state.sides[foe].active.a;
  const lastLines = state.log.slice(-2);

  return (
    <div
      data-testid="battle-scene"
      className="relative w-full aspect-[16/10] overflow-hidden rounded-xl border border-[#28313C] bg-gradient-to-b from-sky-300 via-sky-200 to-emerald-300"
    >
      {/* Camadas do cenário (trocar por arte HD depois) */}
      <div className="absolute inset-x-0 bottom-0 h-[46%] bg-gradient-to-b from-emerald-400 to-emerald-700" />
      <div className="absolute right-[10%] top-[34%] h-[10%] w-[34%] rounded-[50%] bg-emerald-900/35" />
      <div className="absolute left-[8%] bottom-[22%] h-[12%] w-[38%] rounded-[50%] bg-emerald-950/40" />

      {state.weather && (
        <span className="absolute right-3 top-3 text-xl" title={`Clima: ${state.weather}`}>
          {WEATHER_ICON[state.weather] ?? '🌫️'}
        </span>
      )}
      <span className="absolute left-1/2 -translate-x-1/2 top-2 rounded-full bg-black/55 px-3 py-0.5 text-xs font-bold text-white tabular-nums">
        Turno {state.turn}
      </span>

      {theirs && (
        <>
          <div className="absolute right-[14%] top-[18%] h-[30%] w-[26%] flex items-end justify-center">
            <MonSprite mon={theirs} side="front" />
          </div>
          <StatusPlate mon={theirs} align="left" />
        </>
      )}
      {mine && (
        <>
          <div className="absolute left-[12%] bottom-[16%] h-[40%] w-[32%] flex items-end justify-center">
            <MonSprite mon={mine} side="back" />
          </div>
          <StatusPlate mon={mine} align="right" />
        </>
      )}

      <div
        className="absolute inset-x-3 bottom-3 rounded-lg border border-white/20 bg-black/70 px-4 py-2 text-sm text-white min-h-[3.5rem]"
        aria-live="polite"
      >
        {state.winner ? `${state.winner} venceu a batalha!` : lastLines.map((l, i) => <div key={i}>{l}</div>)}
      </div>
    </div>
  );
};
