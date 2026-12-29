import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import {
  BattleRequest,
  BattleRequestMove,
  BattleRequestPokemon,
  BattleState,
  moveNeedsTargetInDoubles,
} from '../../domain/battle/showdownProtocol';
import { getBattleSprite } from '../../domain/battle/battleSprites';

interface BattleControlsProps {
  state: BattleState;
  request: BattleRequest | null;
  submittedRqid: number | null;
  onSendChoice: (choice: string) => void;
  onSendUndo: () => void;
}

const MiniMonIcon: React.FC<{ mon: BattleRequestPokemon }> = ({ mon }) => {
  const sources = getBattleSprite(mon.species, 'front', mon.shiny);
  const [src, setSrc] = useState(sources.fallback);
  useEffect(() => {
    setSrc(sources.fallback);
  }, [sources.fallback]);

  return (
    <img
      src={src}
      alt={mon.species}
      className={`w-10 h-10 object-contain shrink-0 ${mon.fainted ? 'grayscale opacity-45' : ''}`}
    />
  );
};

export const BattleControls: React.FC<BattleControlsProps> = ({
  state,
  request,
  submittedRqid,
  onSendChoice,
  onSendUndo,
}) => {
  const rqid = request?.rqid ?? 0;
  const isWaiting =
    !request ||
    Boolean(request.wait) ||
    Boolean(state.winner || state.tied) ||
    (submittedRqid !== null && submittedRqid === rqid);

  // Team preview selection (1-based indices)
  const [teamOrder, setTeamOrder] = useState<number[]>([]);
  // Multi-slot (Doubles) accumulated choices
  const [slotIndex, setSlotIndex] = useState(0);
  const [slotChoices, setSlotChoices] = useState<string[]>([]);
  const [chosenSwitchSlots, setChosenSwitchSlots] = useState<number[]>([]);
  const [megaEnabled, setMegaEnabled] = useState(false);
  const [pendingTargetMove, setPendingTargetMove] = useState<{
    moveIndex: number;
    move: BattleRequestMove;
    mega: boolean;
  } | null>(null);
  const [panelTab, setPanelTab] = useState<'moves' | 'switch'>('moves');

  useEffect(() => {
    setTeamOrder([]);
    setSlotIndex(0);
    setSlotChoices([]);
    setChosenSwitchSlots([]);
    setMegaEnabled(false);
    setPendingTargetMove(null);
    setPanelTab('moves');
  }, [rqid, request?.teamPreview]);

  const pokemonList = request?.side.pokemon ?? [];
  const isDoubles =
    state.gametype === 'doubles' ||
    (request?.active?.length ?? 0) > 1 ||
    (request?.forceSwitch?.length ?? 0) > 1;

  const activeBenchCandidates = useMemo(
    () =>
      pokemonList
        .map((mon, idx) => ({ mon, slotNum: idx + 1 }))
        .filter(({ mon, slotNum }) => !mon.active && !mon.fainted && !chosenSwitchSlots.includes(slotNum)),
    [pokemonList, chosenSwitchSlots],
  );

  // 1) Batalha encerrada
  if (state.winner || state.tied) {
    return (
      <div className="rounded-xl border border-[#28313C] bg-[#0D1117] px-4 py-3 flex items-center justify-between text-xs text-[#C3CCD6]">
        <span>{state.winner ? `Vitória de ${state.winner}.` : 'Batalha empatada.'}</span>
        <span className="font-mono text-[#8793A1]">Finalizando arena...</span>
      </div>
    );
  }

  // 2) Aguardando turno / oponente
  if (isWaiting) {
    return (
      <div className="rounded-xl border border-[#28313C] bg-[#0D1117] px-4 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs text-[#C3CCD6]">
          <RefreshCw className="w-4 h-4 text-[#38C8E8] animate-spin shrink-0" />
          <span>Aguardando o próximo turno...</span>
        </div>
        {submittedRqid !== null && submittedRqid === rqid && (
          <button
            type="button"
            onClick={onSendUndo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#34404F] bg-[#151B24] text-xs font-semibold text-[#F0F2F5] hover:border-[#38C8E8] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Desfazer
          </button>
        )}
      </div>
    );
  }

  // 3) Prévia de Time (Team Preview)
  if (request.teamPreview) {
    const maxPick = request.maxTeamSize ?? pokemonList.length;
    const togglePick = (slotNum: number) => {
      setTeamOrder((prev) => {
        if (prev.includes(slotNum)) return prev.filter((n) => n !== slotNum);
        if (prev.length >= maxPick) return prev;
        return [...prev, slotNum];
      });
    };

    const handleConfirmTeam = () => {
      const finalOrder = [...teamOrder];
      for (let i = 1; i <= pokemonList.length && finalOrder.length < maxPick; i += 1) {
        if (!finalOrder.includes(i)) finalOrder.push(i);
      }
      onSendChoice(`team ${finalOrder.join('')}`);
    };

    return (
      <div className="rounded-xl border border-[#28313C] bg-[#0D1117] p-3.5 space-y-3" data-testid="battle-team-preview">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[#F0F2F5]">
              Escolha a ordem inicial ({teamOrder.length}/{maxPick})
            </div>
            <div className="text-[11px] text-[#8793A1]">
              Clique nos Pokémon na ordem desejada ou confirme direto.
            </div>
          </div>
          <div className="flex items-center gap-2">
            {teamOrder.length > 0 && (
              <button
                type="button"
                onClick={() => setTeamOrder([])}
                className="px-2.5 py-1.5 rounded border border-[#28313C] bg-[#151B24] text-xs text-[#C3CCD6] hover:text-white cursor-pointer"
              >
                Limpar
              </button>
            )}
            <button
              type="button"
              onClick={handleConfirmTeam}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-[#051B11] text-xs font-bold cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              {teamOrder.length === 0 ? 'Iniciar na ordem atual' : 'Confirmar equipe'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
          {pokemonList.map((mon, idx) => {
            const slotNum = idx + 1;
            const orderPos = teamOrder.indexOf(slotNum);
            const selected = orderPos >= 0;
            return (
              <button
                key={`${mon.ident}-${idx}`}
                type="button"
                onClick={() => togglePick(slotNum)}
                className={`relative rounded-lg border p-2 text-left transition-colors cursor-pointer flex items-center gap-2 ${
                  selected
                    ? 'border-[#38C8E8] bg-[#122536] text-white'
                    : 'border-[#252E3A] bg-[#0B0E14] text-[#C3CCD6] hover:border-[#3A4859]'
                }`}
              >
                {selected && (
                  <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#38C8E8] text-[#051520] text-[11px] font-extrabold flex items-center justify-center">
                    {orderPos + 1}
                  </span>
                )}
                <MiniMonIcon mon={mon} />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{mon.name}</div>
                  <div className="text-[10px] text-[#8793A1] truncate">
                    {mon.item || `Nv${mon.level}`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Função auxiliar para avançar slots (Singles ou Doubles)
  const commitSlotChoice = (choice: string, switchedSlotNum?: number) => {
    const totalSlots = request.forceSwitch
      ? request.forceSwitch.length
      : request.active?.length ?? 1;

    const nextChoices = [...slotChoices];
    nextChoices[slotIndex] = choice;
    const nextUsedSwitches = switchedSlotNum
      ? [...chosenSwitchSlots, switchedSlotNum]
      : chosenSwitchSlots;

    // Avança pulando slots que não precisam de ação (null ou forceSwitch === false)
    let nextIdx = slotIndex + 1;
    while (nextIdx < totalSlots) {
      const needsAction = request.forceSwitch
        ? Boolean(request.forceSwitch[nextIdx])
        : Boolean(request.active?.[nextIdx]);
      if (needsAction) break;
      nextChoices[nextIdx] = 'pass';
      nextIdx += 1;
    }

    if (nextIdx >= totalSlots) {
      onSendChoice(nextChoices.join(', '));
      return;
    }

    setSlotChoices(nextChoices);
    setChosenSwitchSlots(nextUsedSwitches);
    setSlotIndex(nextIdx);
    setMegaEnabled(false);
    setPendingTargetMove(null);
    setPanelTab('moves');
  };

  // 4) Troca obrigatória (Force Switch)
  if (request.forceSwitch) {
    // Se o slot atual não precisa trocar, já pula automaticamente
    const currentNeedsSwitch = Boolean(request.forceSwitch[slotIndex]);
    if (!currentNeedsSwitch) {
      const firstNeeded = request.forceSwitch.findIndex((v, i) => v && !slotChoices[i]);
      if (firstNeeded >= 0 && firstNeeded !== slotIndex) {
        const filled = [...slotChoices];
        for (let i = 0; i < firstNeeded; i += 1) {
          if (!filled[i]) filled[i] = 'pass';
        }
        setSlotChoices(filled);
        setSlotIndex(firstNeeded);
        return null;
      }
    }

    return (
      <div className="rounded-xl border border-amber-400/45 bg-[#0D1117] p-3.5 space-y-2.5" data-testid="battle-force-switch">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold text-amber-200">
            Escolha o próximo Pokémon {isDoubles ? `(Posição ${slotIndex + 1})` : ''}
          </div>
          {activeBenchCandidates.length === 0 && (
            <button
              type="button"
              onClick={() => commitSlotChoice('pass')}
              className="px-3 py-1 rounded bg-[#1A2230] border border-[#34404F] text-xs font-semibold text-white cursor-pointer"
            >
              Continuar
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
          {pokemonList.map((mon, idx) => {
            const slotNum = idx + 1;
            const disabled = mon.active || mon.fainted || chosenSwitchSlots.includes(slotNum);
            return (
              <button
                key={`${mon.ident}-${idx}`}
                type="button"
                disabled={disabled}
                onClick={() => commitSlotChoice(`switch ${slotNum}`, slotNum)}
                className={`rounded-lg border p-2 text-left flex items-center gap-2 transition-colors ${
                  disabled
                    ? 'border-[#1B222D] bg-[#080B10] text-[#5C6877] opacity-55 cursor-not-allowed'
                    : 'border-amber-400/40 bg-[#141A23] text-white hover:border-amber-300 hover:bg-[#1B2432] cursor-pointer'
                }`}
              >
                <MiniMonIcon mon={mon} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold truncate">{mon.name}</div>
                  <div className="text-[10px] font-mono text-[#8793A1]">
                    {mon.fainted ? 'Derrotado' : `${mon.hpPercent}% PS`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 5) Turno ativo (Golpes + Troca)
  const activeSlot = request.active?.[slotIndex] ?? null;
  const activeMon = pokemonList[slotIndex];

  if (!activeSlot) {
    return (
      <div className="rounded-xl border border-[#28313C] bg-[#0D1117] px-4 py-3 text-xs text-[#8793A1]">
        Carregando opções do turno...
      </div>
    );
  }

  const trapped = Boolean(activeSlot.trapped || activeSlot.maybeTrapped);
  const foeSideId = request.side.id === 'p1' ? 'p2' : 'p1';
  const foeA = state.sides[foeSideId].active.a;
  const foeB = state.sides[foeSideId].active.b;
  const allySlot = slotIndex === 0 ? state.sides[request.side.id].active.b : state.sides[request.side.id].active.a;
  const allyTargetToken = slotIndex === 0 ? '-2' : '-1';

  const handleSelectMove = (move: BattleRequestMove, moveIdx: number) => {
    const moveNumber = moveIdx + 1;
    const useMega = Boolean(activeSlot.canMegaEvo && megaEnabled);
    if (isDoubles && moveNeedsTargetInDoubles(move.target)) {
      setPendingTargetMove({ moveIndex: moveNumber, move, mega: useMega });
      return;
    }
    commitSlotChoice(`move ${moveNumber}${useMega ? ' mega' : ''}`);
  };

  return (
    <div className="rounded-xl border border-[#28313C] bg-[#0D1117] p-3.5 space-y-3" data-testid="battle-controls">
      {/* Barra superior dos controles */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {slotIndex > 0 && (
            <button
              type="button"
              onClick={() => {
                setSlotIndex((prev) => Math.max(0, prev - 1));
                setPendingTargetMove(null);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#2C3745] bg-[#131922] text-[11px] text-[#C3CCD6] hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              Voltar
            </button>
          )}
          <span className="text-xs font-bold text-[#F0F2F5]">
            Ação de <span className="text-[#38C8E8]">{activeMon?.name || `Pokémon ${slotIndex + 1}`}</span>
          </span>
          {activeMon && (
            <span className="text-[11px] font-mono text-[#8793A1]">
              {activeMon.hpText} PS
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {activeSlot.canMegaEvo && (
            <button
              type="button"
              onClick={() => setMegaEnabled((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer transition-colors ${
                megaEnabled
                  ? 'border-fuchsia-400 bg-fuchsia-500/25 text-fuchsia-200'
                  : 'border-[#34404F] bg-[#131922] text-[#C3CCD6] hover:border-fuchsia-400/60'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              Mega Evolução
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setPanelTab('moves');
              setPendingTargetMove(null);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-semibold cursor-pointer ${
              panelTab === 'moves'
                ? 'border-[#38C8E8] bg-[#122536] text-white'
                : 'border-[#252E3A] bg-[#0B0E14] text-[#8793A1] hover:text-white'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            Golpes
          </button>
          <button
            type="button"
            disabled={trapped}
            onClick={() => {
              setPanelTab('switch');
              setPendingTargetMove(null);
            }}
            title={trapped ? 'Preso em campo neste turno' : 'Trocar Pokémon'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-semibold ${
              trapped
                ? 'border-[#1B222D] bg-[#080B10] text-[#5C6877] opacity-55 cursor-not-allowed'
                : panelTab === 'switch'
                  ? 'border-emerald-400 bg-emerald-500/15 text-emerald-100 cursor-pointer'
                  : 'border-[#252E3A] bg-[#0B0E14] text-[#8793A1] hover:text-white cursor-pointer'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Trocar
          </button>
        </div>
      </div>

      {/* Seletor de Alvo em Doubles */}
      {pendingTargetMove ? (
        <div className="rounded-lg border border-[#38C8E8]/50 bg-[#0B1622] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#9DDDF0]">
              Escolha o alvo de {pendingTargetMove.move.move}
            </span>
            <button
              type="button"
              onClick={() => setPendingTargetMove(null)}
              className="text-xs text-[#8793A1] hover:text-white cursor-pointer"
            >
              Cancelar
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {foeA && !foeA.fainted && (
              <button
                type="button"
                onClick={() =>
                  commitSlotChoice(
                    `move ${pendingTargetMove.moveIndex}${pendingTargetMove.mega ? ' mega' : ''} +1`,
                  )
                }
                className="rounded border border-red-400/50 bg-red-500/10 hover:bg-red-500/20 px-3 py-2 text-left text-xs text-white cursor-pointer"
              >
                <div className="font-bold">{foeA.name}</div>
                <div className="text-[10px] text-red-200">Inimigo Esquerda · {foeA.hpPercent}%</div>
              </button>
            )}
            {foeB && !foeB.fainted && (
              <button
                type="button"
                onClick={() =>
                  commitSlotChoice(
                    `move ${pendingTargetMove.moveIndex}${pendingTargetMove.mega ? ' mega' : ''} +2`,
                  )
                }
                className="rounded border border-red-400/50 bg-red-500/10 hover:bg-red-500/20 px-3 py-2 text-left text-xs text-white cursor-pointer"
              >
                <div className="font-bold">{foeB.name}</div>
                <div className="text-[10px] text-red-200">Inimigo Direita · {foeB.hpPercent}%</div>
              </button>
            )}
            {allySlot && !allySlot.fainted && pendingTargetMove.move.target !== 'adjacentFoe' && (
              <button
                type="button"
                onClick={() =>
                  commitSlotChoice(
                    `move ${pendingTargetMove.moveIndex}${pendingTargetMove.mega ? ' mega' : ''} ${allyTargetToken}`,
                  )
                }
                className="rounded border border-emerald-400/50 bg-emerald-500/10 hover:bg-emerald-500/20 px-3 py-2 text-left text-xs text-white cursor-pointer"
              >
                <div className="font-bold">{allySlot.name}</div>
                <div className="text-[10px] text-emerald-200">Aliado · {allySlot.hpPercent}%</div>
              </button>
            )}
          </div>
        </div>
      ) : panelTab === 'moves' ? (
        /* Grid 2x2 de Golpes */
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {activeSlot.moves.map((move, idx) => {
            const disabled = Boolean(move.disabled);
            return (
              <button
                key={`${move.id}-${idx}`}
                type="button"
                disabled={disabled}
                onClick={() => handleSelectMove(move, idx)}
                className={`rounded-lg border px-3.5 py-2.5 text-left transition-all flex items-center justify-between gap-2 ${
                  disabled
                    ? 'border-[#1B222D] bg-[#080B10] text-[#5C6877] opacity-55 cursor-not-allowed'
                    : 'border-[#2C3B4E] bg-[#121924] text-white hover:border-[#38C8E8] hover:bg-[#172334] cursor-pointer active:scale-[0.99]'
                }`}
              >
                <span className="text-sm font-bold truncate">{move.move}</span>
                {typeof move.pp === 'number' && typeof move.maxpp === 'number' && (
                  <span
                    className={`text-xs font-mono tabular-nums shrink-0 ${
                      move.pp === 0 ? 'text-red-400' : 'text-[#9DDDF0]'
                    }`}
                  >
                    PP {move.pp}/{move.maxpp}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        /* Grid de Troca de Equipe */
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
          {pokemonList.map((mon, idx) => {
            const slotNum = idx + 1;
            const disabled = mon.active || mon.fainted || chosenSwitchSlots.includes(slotNum);
            return (
              <button
                key={`${mon.ident}-${idx}`}
                type="button"
                disabled={disabled}
                onClick={() => commitSlotChoice(`switch ${slotNum}`, slotNum)}
                className={`rounded-lg border p-2 text-left flex items-center gap-2 transition-colors ${
                  disabled
                    ? 'border-[#1B222D] bg-[#080B10] text-[#5C6877] opacity-55 cursor-not-allowed'
                    : 'border-emerald-500/35 bg-[#121C1B] text-white hover:border-emerald-400 hover:bg-[#172624] cursor-pointer'
                }`}
              >
                <MiniMonIcon mon={mon} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold truncate">{mon.name}</div>
                  <div className="text-[10px] font-mono text-[#8793A1]">
                    {mon.active ? 'Em campo' : mon.fainted ? 'Derrotado' : `${mon.hpPercent}% PS`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
