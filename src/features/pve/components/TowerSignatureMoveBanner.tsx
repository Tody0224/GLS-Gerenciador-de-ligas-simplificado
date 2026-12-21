import React, { useEffect, useState } from 'react';
import { Gift, Sparkles } from 'lucide-react';
import {
  PvEPendingSignatureMove,
  PvERoguelikeMemberPreview,
} from '../../../domain/models/pve';
import { getPvESpriteCandidates } from '../../../domain/pveRules';
import { ClaimTowerSignatureMoveParams } from '../../../store/usePvEStore';

interface TowerSignatureMoveBannerProps {
  pending: PvEPendingSignatureMove[];
  party: PvERoguelikeMemberPreview[];
  mutatingRun: boolean;
  onClaim: (
    params: ClaimTowerSignatureMoveParams
  ) => Promise<{ ok: boolean; error?: string; learnedMove?: string } | void> | void;
}

const SigSprite: React.FC<{
  dexNum: number;
  species: string;
  spriteId?: string;
}> = ({ dexNum, species, spriteId }) => {
  const candidates = getPvESpriteCandidates(dexNum, spriteId, species);
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
  }, [dexNum, species, spriteId]);

  const url = candidates[step] ?? null;

  return (
    <div className="w-12 h-12 shrink-0 rounded bg-[#141A24] border border-emerald-500/35 flex items-center justify-center overflow-hidden p-1">
      {url ? (
        <img
          src={url}
          alt={species}
          loading="lazy"
          className="w-full h-full object-contain"
          onError={() => setStep((prev) => prev + 1)}
        />
      ) : (
        <span className="font-mono text-[10px] font-semibold text-[#8793A1]">
          {species.slice(0, 3).toUpperCase()}
        </span>
      )}
    </div>
  );
};

const SignatureMoveCard: React.FC<{
  entry: PvEPendingSignatureMove;
  member: PvERoguelikeMemberPreview | null;
  mutatingRun: boolean;
  onClaim: TowerSignatureMoveBannerProps['onClaim'];
}> = ({ entry, member, mutatingRun, onClaim }) => {
  const [selectedMoveName, setSelectedMoveName] = useState(entry.moves[0]?.name || '');
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!entry.moves.some((m) => m.name === selectedMoveName)) {
      setSelectedMoveName(entry.moves[0]?.name || '');
    }
  }, [entry.moves, selectedMoveName]);

  const currentMoves = member?.moves || [];
  const chosenMove = entry.moves.find((m) => m.name === selectedMoveName) || entry.moves[0];
  const hasAssaultVest = (member?.item || '').trim().toLowerCase() === 'assault vest';
  const blockedByAV = Boolean(hasAssaultVest && chosenMove?.category === 'Status');

  const handleConfirm = async () => {
    if (!chosenMove || blockedByAV) return;
    setLocalError(null);
    const res = await onClaim({
      partyIndex: entry.partyIndex,
      moveName: chosenMove.name,
      moveSlotIndex: selectedSlot,
    });
    if (res && typeof res === 'object' && 'ok' in res && !res.ok) {
      setLocalError(res.error || 'Não foi possível aprender este golpe assinatura.');
    }
  };

  const handleSkip = async () => {
    setLocalError(null);
    const res = await onClaim({
      partyIndex: entry.partyIndex,
      skip: true,
    });
    if (res && typeof res === 'object' && 'ok' in res && !res.ok) {
      setLocalError(res.error || 'Não foi possível manter os golpes atuais.');
    }
  };

  return (
    <div
      className="rounded border border-emerald-500/40 bg-[#0B0E14] p-3.5 space-y-3"
      data-testid={`signature-move-card-${entry.partyIndex}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <SigSprite dexNum={entry.dexNum} species={entry.species} spriteId={entry.spriteId} />
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#F0F2F5] truncate">{entry.species}</div>
            <div className="text-[11px] text-emerald-300 font-medium">
              Forma final atingida · golpe assinatura liberado grátis (0 moedas)
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={mutatingRun}
          onClick={() => void handleSkip()}
          className="px-2.5 py-1.5 rounded text-[11px] font-medium bg-[#141A24] border border-[#2F3A48] text-[#C8D2DE] hover:text-[#F0F2F5] hover:border-[#4A586B] transition-colors cursor-pointer disabled:opacity-50"
        >
          Manter golpes atuais
        </button>
      </div>

      {/* Opções de golpe assinatura */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-mono uppercase tracking-[0.06em] text-[#8793A1]">
          1. Escolha o golpe assinatura grátis
        </div>
        <div
          className={`grid grid-cols-1 gap-2 ${
            entry.moves.length > 1 ? 'sm:grid-cols-2 lg:grid-cols-3' : ''
          }`}
        >
          {entry.moves.map((mv) => {
            const isSelected = chosenMove?.name === mv.name;
            const catLabel =
              mv.category === 'Physical'
                ? 'Fís'
                : mv.category === 'Special'
                  ? 'Esp'
                  : 'Status';
            const mvBlockedByAV = hasAssaultVest && mv.category === 'Status';
            return (
              <button
                key={mv.name}
                type="button"
                disabled={mutatingRun}
                onClick={() => {
                  setLocalError(null);
                  setSelectedMoveName(mv.name);
                }}
                className={`rounded border px-3 py-2 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? mvBlockedByAV
                      ? 'border-amber-400/70 bg-amber-500/10'
                      : 'border-emerald-400 bg-emerald-500/12'
                    : 'border-[#242E3B] bg-[#101621] hover:border-emerald-400/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#F0F2F5] truncate">{mv.name}</span>
                  <span className="text-[10px] font-mono text-emerald-300 shrink-0">
                    {mv.type} · {catLabel}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-[#8793A1] mt-0.5">
                  <span>BP: {mv.basePower > 0 ? mv.basePower : '—'}</span>
                  <span>Prec: {mv.accuracy}%</span>
                  {mv.priority !== 0 && (
                    <span className="text-emerald-300">
                      Prio {mv.priority > 0 ? `+${mv.priority}` : mv.priority}
                    </span>
                  )}
                </div>
                {mv.shortDesc && (
                  <p className="text-[10px] text-[#9AA6B4] mt-1 line-clamp-2 leading-snug">
                    {mv.shortDesc}
                  </p>
                )}
                {mvBlockedByAV && (
                  <p className="text-[10px] text-amber-300 mt-1 font-medium">
                    Assault Vest bloqueia golpes de Status.
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 slots de golpe para substituir */}
      {currentMoves.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-[0.06em] text-[#8793A1]">
            2. Qual golpe substituir?
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {currentMoves.slice(0, 4).map((mvName, slotIdx) => {
              const isSlotSelected = selectedSlot === slotIdx;
              return (
                <button
                  key={`${entry.partyIndex}-slot-${slotIdx}-${mvName}`}
                  type="button"
                  disabled={mutatingRun}
                  onClick={() => setSelectedSlot(slotIdx)}
                  className={`px-2.5 py-2 rounded border text-left transition-colors cursor-pointer ${
                    isSlotSelected
                      ? 'border-emerald-400 bg-emerald-500/12 text-[#F0F2F5]'
                      : 'border-[#242E3B] bg-[#101621] text-[#C3CCD6] hover:border-[#3E4C5E]'
                  }`}
                >
                  <div className="text-[10px] font-mono text-[#8793A1]">Slot #{slotIdx + 1}</div>
                  <div className="text-xs font-mono font-semibold truncate">{mvName}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {localError && (
        <div className="text-xs text-red-300 bg-red-500/10 border border-red-500/35 rounded px-3 py-1.5">
          {localError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#8793A1]">
          <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>Não gasta moedas e não consome seu limite 1/1 do Dojo de Golpes.</span>
        </span>

        <button
          type="button"
          disabled={mutatingRun || !chosenMove || blockedByAV}
          onClick={() => void handleConfirm()}
          data-testid={`claim-signature-move-btn-${entry.partyIndex}`}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold bg-emerald-400 text-[#080A0E] hover:bg-emerald-300 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Gift className="w-3.5 h-3.5" />
          <span>Aprender {chosenMove?.name} (Grátis)</span>
        </button>
      </div>
    </div>
  );
};

export const TowerSignatureMoveBanner: React.FC<TowerSignatureMoveBannerProps> = ({
  pending,
  party,
  mutatingRun,
  onClaim,
}) => {
  if (!pending || pending.length === 0) return null;

  return (
    <section
      className="rounded border border-emerald-500/50 bg-[#0A1412] p-3.5 sm:p-4 space-y-3"
      data-testid="tower-signature-move-banner"
    >
      <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.06em] text-emerald-300">
        <Gift className="w-4 h-4 shrink-0" />
        <span>Golpe Assinatura Grátis na Forma Final</span>
      </div>

      <div className="space-y-3">
        {pending.map((entry) => (
          <SignatureMoveCard
            key={`${entry.lineId}-${entry.partyIndex}-${entry.species}`}
            entry={entry}
            member={party[entry.partyIndex] || null}
            mutatingRun={mutatingRun}
            onClaim={onClaim}
          />
        ))}
      </div>
    </section>
  );
};
