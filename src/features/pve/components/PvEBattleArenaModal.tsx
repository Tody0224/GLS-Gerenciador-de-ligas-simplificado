import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Flame,
  Gift,
  GitBranch,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import {
  PvEActiveSession,
  PvEResultSummary,
  PvERoguelikeRun,
  PvEShopDivision,
} from '../../../domain/models/pve';
import { getPvESpriteCandidates } from '../../../domain/pveRules';
import { useEscapeKey } from '../../../hooks/useEscapeKey';
import { GlsGeoLoader } from '../../../components/gls';
import { ItemSprite } from '../../../components/pokemon/ItemSprite';
import { TypeBadge } from '../../../components/pokemon/TypeBadge';

const DIVISION_LABELS: Record<PvEShopDivision, string> = {
  items: 'Loja de Itens',
  moves: 'Dojo de Golpes',
  abilities: 'Laboratório de Habilidades',
};

const PostBattleSprite: React.FC<{
  dexNum: number;
  species: string;
  spriteId?: string;
}> = ({ dexNum, species, spriteId }) => {
  const candidates = useMemo(
    () => getPvESpriteCandidates(dexNum, spriteId, species),
    [dexNum, spriteId, species]
  );
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
  }, [dexNum, spriteId, species]);

  const url = candidates[step] ?? null;

  return (
    <div className="w-12 h-12 shrink-0 rounded bg-[#141A24] border border-[#222B36] flex items-center justify-center overflow-hidden p-0.5">
      {url ? (
        <img
          src={url}
          alt={species}
          loading="lazy"
          className="w-full h-full object-contain"
          onError={() => setStep((prev) => prev + 1)}
        />
      ) : (
        <span className="font-mono text-xs font-semibold text-[#8793A1]">
          {species.slice(0, 3).toUpperCase()}
        </span>
      )}
    </div>
  );
};

interface PvEBattleArenaModalProps {
  session: PvEActiveSession;
  authToken?: string;
  towerRun?: PvERoguelikeRun | null;
  mutatingTowerRun?: boolean;
  onPickTowerChoice?: (params: {
    choiceId?: string;
  }) => Promise<{ ok: boolean; error?: string } | void>;
  onTowerRunUpdated?: (run: PvERoguelikeRun) => void;
  onClose: (forfeitIfActive: boolean) => void;
  onRetry: () => void;
  onBattleCompleted: () => void;
}

export const PvEBattleArenaModal: React.FC<PvEBattleArenaModalProps> = ({
  session,
  authToken,
  towerRun = null,
  mutatingTowerRun = false,
  onPickTowerChoice,
  onTowerRunUpdated,
  onClose,
  onRetry,
  onBattleCompleted,
}) => {
  const [isLoadingFrame, setIsLoadingFrame] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [resultSummary, setResultSummary] = useState<PvEResultSummary | null>(null);
  const [showArenaEndBar, setShowArenaEndBar] = useState(false);
  const [postBattleStage, setPostBattleStage] = useState<'arena' | 'closing_arena' | 'summary'>(
    'arena'
  );
  const [pickingChoiceId, setPickingChoiceId] = useState<string | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  const [syncedTowerRun, setSyncedTowerRun] = useState<PvERoguelikeRun | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const battleCompletedRef = useRef(false);
  const overviewRefreshedRef = useRef(false);
  const winSeenRef = useRef(false);
  const winAnimDoneRef = useRef(false);
  const endBarRevealedRef = useRef(false);
  const summaryOpenedRef = useRef(false);
  const postBattleStageRef = useRef<'arena' | 'closing_arena' | 'summary'>('arena');
  const pendingResultRef = useRef<PvEResultSummary | null>(null);
  const resultSummaryRef = useRef<PvEResultSummary | null>(null);
  const syncedTowerRunRef = useRef<PvERoguelikeRun | null>(null);
  const graceTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const closeTransitionTimerRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  const onBattleCompletedRef = useRef(onBattleCompleted);
  const onTowerRunUpdatedRef = useRef(onTowerRunUpdated);
  const pollStatusRef = useRef<(() => Promise<void>) | null>(null);

  // Nunca fecha a arena automaticamente (evita cortar o último turno);
  // os timers abaixo revelam a faixa de resultado e destacam o botão X Fechar no topo.
  const SHOWDOWN_END_SETTLE_MS = 450;
  const WIN_SEEN_BANNER_FALLBACK_MS = 7500;
  const POLL_ONLY_BANNER_FALLBACK_MS = 5500;
  const ARENA_CLOSE_BEFORE_CARD_MS = 240;

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    onBattleCompletedRef.current = onBattleCompleted;
  }, [onBattleCompleted]);

  useEffect(() => {
    onTowerRunUpdatedRef.current = onTowerRunUpdated;
  }, [onTowerRunUpdated]);

  useEffect(() => {
    postBattleStageRef.current = postBattleStage;
  }, [postBattleStage]);

  useEffect(() => {
    resultSummaryRef.current = resultSummary;
  }, [resultSummary]);

  const triggerOverviewRefresh = (force = false) => {
    if (!force && overviewRefreshedRef.current) return;
    overviewRefreshedRef.current = true;
    onBattleCompletedRef.current();
  };

  const clearEndTimers = () => {
    if (graceTimerRef.current !== null) {
      window.clearTimeout(graceTimerRef.current);
      graceTimerRef.current = null;
    }
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (closeTransitionTimerRef.current !== null) {
      window.clearTimeout(closeTransitionTimerRef.current);
      closeTransitionTimerRef.current = null;
    }
  };

  const openPostBattleSummary = () => {
    if (summaryOpenedRef.current || !resultSummaryRef.current) return;
    summaryOpenedRef.current = true;
    clearEndTimers();
    setConfirmExitOpen(false);
    // Garante que o overview seja atualizado mesmo se o jogador fechar a arena antes da faixa final
    triggerOverviewRefresh(!syncedTowerRunRef.current);
    // Fecha/desmonta completamente a janela do Showdown antes de exibir o card
    setPostBattleStage('closing_arena');
    postBattleStageRef.current = 'closing_arena';

    closeTransitionTimerRef.current = window.setTimeout(() => {
      closeTransitionTimerRef.current = null;
      setPostBattleStage('summary');
      postBattleStageRef.current = 'summary';
    }, ARENA_CLOSE_BEFORE_CARD_MS);
  };

  useEscapeKey(true, () => {
    if (postBattleStageRef.current === 'summary') {
      onCloseRef.current(false);
    } else if (postBattleStageRef.current === 'closing_arena') {
      return;
    } else if (resultSummaryRef.current) {
      openPostBattleSummary();
    } else {
      setConfirmExitOpen((prev) => !prev);
    }
  });

  useEffect(() => {
    setIsLoadingFrame(true);
    setConfirmExitOpen(false);
    setResultSummary(null);
    setSyncedTowerRun(null);
    setShowArenaEndBar(false);
    setPostBattleStage('arena');
    setPickingChoiceId(null);
    setPickError(null);
    battleCompletedRef.current = false;
    overviewRefreshedRef.current = false;
    winSeenRef.current = false;
    winAnimDoneRef.current = false;
    endBarRevealedRef.current = false;
    summaryOpenedRef.current = false;
    postBattleStageRef.current = 'arena';
    resultSummaryRef.current = null;
    syncedTowerRunRef.current = null;
    pendingResultRef.current = null;
    clearEndTimers();

    return () => {
      clearEndTimers();
    };
  }, [session.sessionId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      iframeRef.current?.contentWindow?.postMessage({ type: 'GLS_RESIZE_ARENA' }, '*');
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isExpanded]);

  useEffect(() => {
    if (!showArenaEndBar) return;
    const timer = window.setTimeout(() => {
      iframeRef.current?.contentWindow?.postMessage({ type: 'GLS_RESIZE_ARENA' }, '*');
    }, 60);
    return () => window.clearTimeout(timer);
  }, [showArenaEndBar]);

  const revealArenaEndBar = (summary: PvEResultSummary) => {
    if (endBarRevealedRef.current) return;
    endBarRevealedRef.current = true;
    if (graceTimerRef.current !== null) {
      window.clearTimeout(graceTimerRef.current);
      graceTimerRef.current = null;
    }
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    pendingResultRef.current = null;

    // Atualiza o overview em segundo plano para os cards já estarem prontos quando o jogador clicar em voltar
    triggerOverviewRefresh();
    setResultSummary(summary);
    resultSummaryRef.current = summary;
    setConfirmExitOpen(false);
    // Mantém a janela do Showdown aberta até o jogador clicar em "X Fechar" no topo
    setShowArenaEndBar(true);
  };

  const scheduleFallbackEndBar = (delayMs: number) => {
    if (endBarRevealedRef.current) return;
    if (graceTimerRef.current !== null) {
      window.clearTimeout(graceTimerRef.current);
      graceTimerRef.current = null;
    }
    graceTimerRef.current = window.setTimeout(() => {
      graceTimerRef.current = null;
      const queued = pendingResultRef.current;
      if (!queued) return;
      revealArenaEndBar(queued);
    }, delayMs);
  };

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!event.data || typeof event.data !== 'object') return;
      if (event.data.type === 'SHOWDOWN_BATTLE_STARTED') {
        setIsLoadingFrame(false);
      } else if (event.data.type === 'SHOWDOWN_BATTLE_WIN_SEEN') {
        // Iframe confirmou |win|/|tie| e ainda está animando o fim da batalha:
        // estende o fallback da faixa para aparecer após o encerramento da animação.
        winSeenRef.current = true;
        if (pendingResultRef.current && !winAnimDoneRef.current && !endBarRevealedRef.current) {
          scheduleFallbackEndBar(WIN_SEEN_BANNER_FALLBACK_MS);
        }
      } else if (event.data.type === 'SHOWDOWN_BATTLE_END') {
        winSeenRef.current = true;
        winAnimDoneRef.current = true;
        if (graceTimerRef.current !== null) {
          window.clearTimeout(graceTimerRef.current);
          graceTimerRef.current = null;
        }
        if (pendingResultRef.current && !endBarRevealedRef.current) {
          if (settleTimerRef.current !== null) {
            window.clearTimeout(settleTimerRef.current);
          }
          settleTimerRef.current = window.setTimeout(() => {
            settleTimerRef.current = null;
            const summary = pendingResultRef.current;
            if (summary) revealArenaEndBar(summary);
          }, SHOWDOWN_END_SETTLE_MS);
        } else if (!endBarRevealedRef.current) {
          // Caso a animação termine antes do próximo tick de polling, consulta imediatamente
          void pollStatusRef.current?.();
        }
      } else if (event.data.type === 'GLS_CLOSE_ARENA') {
        if (resultSummaryRef.current && postBattleStageRef.current === 'arena') {
          openPostBattleSummary();
        } else {
          onCloseRef.current(!battleCompletedRef.current);
        }
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const pollStatus = async () => {
      if (cancelled || battleCompletedRef.current) return;
      try {
        const headers: Record<string, string> = {};
        if (authToken) headers.Authorization = `Bearer ${authToken}`;
        const res = await fetch(
          `/api/pve/sessions/${encodeURIComponent(session.sessionId)}/status`,
          { headers }
        );
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!data?.ok || cancelled) return;

        if (data.isCompleted && data.resultSummary && !battleCompletedRef.current) {
          battleCompletedRef.current = true;
          const summary = data.resultSummary as PvEResultSummary;
          if (data.towerRun) {
            const nextTowerRun = data.towerRun as PvERoguelikeRun;
            syncedTowerRunRef.current = nextTowerRun;
            setSyncedTowerRun(nextTowerRun);
            onTowerRunUpdatedRef.current?.(nextTowerRun);
          }
          // Atualiza o overview imediatamente ao confirmar o fim da batalha
          triggerOverviewRefresh();
          // Já disponibiliza o resultado para evitar aviso de desistência caso o jogador clique em sair
          setResultSummary(summary);
          resultSummaryRef.current = summary;
          pendingResultRef.current = summary;
          if (winAnimDoneRef.current) {
            if (settleTimerRef.current !== null) {
              window.clearTimeout(settleTimerRef.current);
            }
            settleTimerRef.current = window.setTimeout(() => {
              settleTimerRef.current = null;
              if (cancelled || !pendingResultRef.current) return;
              revealArenaEndBar(pendingResultRef.current);
            }, SHOWDOWN_END_SETTLE_MS);
          } else {
            scheduleFallbackEndBar(
              winSeenRef.current ? WIN_SEEN_BANNER_FALLBACK_MS : POLL_ONLY_BANNER_FALLBACK_MS
            );
          }
        }
      } catch {
        // Ignora erro transitório de polling
      }
    };

    pollStatusRef.current = pollStatus;
    const interval = window.setInterval(pollStatus, 1800);
    return () => {
      cancelled = true;
      pollStatusRef.current = null;
      window.clearInterval(interval);
    };
  }, [session.sessionId, authToken]);

  const handleToggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'GLS_SET_MUTE', muted: next },
        '*'
      );
      return next;
    });
  };

  const handleRequestClose = () => {
    if (resultSummaryRef.current) {
      openPostBattleSummary();
    } else {
      setConfirmExitOpen(true);
    }
  };

  if (postBattleStage !== 'arena') {
    const isTowerVictory = Boolean(
      resultSummary &&
        resultSummary.mode === 'tower' &&
        resultSummary.playerWon &&
        resultSummary.tower?.clearedNow &&
        !resultSummary.tower?.towerCompleted
    );
    const effectiveTowerRun =
      syncedTowerRun &&
      (!towerRun ||
        (towerRun.phase !== 'reward_draft' &&
          syncedTowerRun.phase === 'reward_draft' &&
          (towerRun.floorsCleared ?? 0) < (syncedTowerRun.floorsCleared ?? 0)))
        ? syncedTowerRun
        : towerRun ?? syncedTowerRun;
    const towerChoices =
      isTowerVictory && effectiveTowerRun?.phase === 'reward_draft'
        ? effectiveTowerRun.pendingChoices || []
        : [];
    const isRecruitBlocked = Boolean(effectiveTowerRun?.augmentModifiers?.recruitBlocked);
    const hasChoiceCards = towerChoices.length > 0 && !isRecruitBlocked;
    const isWaitingRewardDraft = Boolean(
      isTowerVictory &&
        resultSummary?.tower?.needsRewardDraft &&
        !isRecruitBlocked &&
        !hasChoiceCards &&
        effectiveTowerRun?.phase !== 'reward_draft'
    );
    const canQuickPickChoice = Boolean(
      hasChoiceCards && onPickTowerChoice && effectiveTowerRun && effectiveTowerRun.party.length < 6
    );
    const isPartyFull = Boolean(effectiveTowerRun && effectiveTowerRun.party.length >= 6);
    const chosenDivision =
      effectiveTowerRun?.chosenShopDivision ??
      effectiveTowerRun?.shop?.chosenDivision ??
      resultSummary?.tower?.chosenShopDivision ??
      null;
    const earnedCoinsDisplay =
      typeof resultSummary?.tower?.coinsEarned === 'number' &&
      resultSummary.tower.coinsEarned > 0
        ? resultSummary.tower.coinsEarned
        : (effectiveTowerRun?.lastCoinsEarned ?? resultSummary?.tower?.coinsEarned ?? 0);
    const pendingBranchCount =
      effectiveTowerRun?.pendingBranchEvolutions?.length ??
      resultSummary?.tower?.pendingBranchEvolutionsCount ??
      0;

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto transition-opacity duration-200"
        role="dialog"
        aria-modal="true"
        aria-label={
          resultSummary?.playerWon ? 'Vitória confirmada' : 'Resultado da batalha PvE'
        }
        data-testid={
          postBattleStage === 'summary' ? 'pve-post-battle-summary' : 'pve-arena-closing'
        }
      >
        {postBattleStage === 'summary' && resultSummary && (
          <div
            className={`w-full my-auto bg-[#11151B] border border-[#28313C] rounded overflow-hidden shadow-2xl ${
              hasChoiceCards ? 'max-w-3xl' : 'max-w-xl'
            }`}
          >
            <div
              className="h-[2px] w-full"
              style={{
                background: resultSummary.playerWon ? 'var(--gls-rainbow)' : '#EF4444',
              }}
            />
            <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {resultSummary.playerWon ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-400 shrink-0" />
                    )}
                    <h3
                      className="text-xl font-bold text-[#F0F2F5]"
                      style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                    >
                      {resultSummary.playerWon ? 'Vitória Confirmada' : 'Derrota na Arena'}
                    </h3>
                  </div>
                  <p className="text-xs text-[#8793A1]">
                    {resultSummary.title} ·{' '}
                    <span className="font-mono tabular-nums">
                      {resultSummary.turns} turnos
                    </span>{' '}
                    ·{' '}
                    <span className="font-mono tabular-nums">
                      {resultSummary.playerRemaining} Pokémon restantes
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onCloseRef.current(false)}
                  aria-label="Fechar resumo da batalha"
                  className="p-1.5 rounded text-[#8793A1] hover:text-[#F0F2F5] hover:bg-[#1A2029] border border-transparent hover:border-[#28313C] transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Evoluções Roguelike ocorridas após a vitória */}
              {resultSummary.mode === 'tower' &&
                resultSummary.tower?.evolutions &&
                resultSummary.tower.evolutions.length > 0 && (
                  <div className="border border-emerald-500/35 rounded bg-emerald-500/8 p-3.5 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                      <Sparkles className="w-4 h-4 text-emerald-400" />
                      <span>Evoluções na sua equipe!</span>
                    </div>
                    <div className="space-y-1 text-xs font-mono text-[#F0F2F5]">
                      {resultSummary.tower.evolutions.map((evo) => (
                        <div key={`${evo.lineId}-${evo.toSpecies}`}>
                          {evo.fromSpecies} →{' '}
                          <span className="text-emerald-300 font-bold">{evo.toSpecies}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {/* Atualizações de Streak / Torre */}
              {resultSummary.mode === 'daily' && (
                <div className="inline-flex items-center gap-1.5 font-mono text-xs text-emerald-400">
                  <Flame className="w-4 h-4" />
                  <span>
                    Streak diário: {resultSummary.streak.currentStreak}d
                    {resultSummary.streak.incremented ? ' (+1 hoje!)' : ''}
                    {' · '}máx {resultSummary.streak.bestStreak}d
                  </span>
                </div>
              )}

              {resultSummary.mode === 'tower' && resultSummary.tower?.towerCompleted && (
                <div className="inline-flex items-center gap-1.5 font-mono text-xs text-emerald-400">
                  <Trophy className="w-4 h-4" />
                  <span>Torre Roguelike conquistada por completo!</span>
                </div>
              )}

              {resultSummary.mode === 'tower' && !resultSummary.playerWon && (
                <div className="text-xs text-red-300">
                  Sua escalada terminou no Andar {resultSummary.tower?.floorNumber ?? 1}.
                  Inicie uma nova run na Torre Roguelike!
                </div>
              )}

              {/* Recompensas claras da vitória na Torre */}
              {isTowerVictory && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="rounded border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 flex items-center gap-2.5">
                    <Coins className="w-4 h-4 text-amber-300 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono uppercase tracking-[0.06em] text-amber-200/80">
                        Recompensa
                      </div>
                      <div className="text-xs font-bold font-mono text-amber-200 tabular-nums">
                        +{earnedCoinsDisplay} moedas
                      </div>
                    </div>
                  </div>

                  <div className="rounded border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 flex items-center gap-2.5">
                    <Gift className="w-4 h-4 text-emerald-300 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono uppercase tracking-[0.06em] text-emerald-200/80">
                        Loja da Rota
                      </div>
                      <div className="text-xs font-bold text-emerald-200 truncate">
                        {chosenDivision
                          ? `1× ${DIVISION_LABELS[chosenDivision]} grátis`
                          : 'Loja liberada'}
                      </div>
                    </div>
                  </div>

                  <div className="rounded border border-[#38C8E8]/35 bg-[#38C8E8]/10 px-3 py-2.5 flex items-center gap-2.5">
                    {pendingBranchCount > 0 ? (
                      <GitBranch className="w-4 h-4 text-[#38C8E8] shrink-0" />
                    ) : (
                      <Trophy className="w-4 h-4 text-[#38C8E8] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono uppercase tracking-[0.06em] text-[#9DDDF0]">
                        {pendingBranchCount > 0 ? 'Evolução Opcional' : 'Recrutamento'}
                      </div>
                      <div className="text-xs font-bold text-[#F0F2F5] truncate">
                        {pendingBranchCount > 0
                          ? `${pendingBranchCount} Pokémon ${
                              pendingBranchCount > 1 ? 'prontos' : 'pronto'
                            }`
                          : isRecruitBlocked
                            ? 'Bloqueado'
                            : isWaitingRewardDraft
                              ? 'Carregando...'
                              : isPartyFull
                                ? 'Troca (6/6)'
                                : `Escolha 1 de ${towerChoices.length || 3}`}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {isWaitingRewardDraft && (
                <div
                  className="rounded border border-[#28313C] bg-[#0B0E14] px-3.5 py-3 flex items-center gap-2.5 text-xs text-[#A9B5C2]"
                  data-testid="post-battle-choices-loading"
                >
                  <Loader2 className="w-4 h-4 text-[#38C8E8] animate-spin shrink-0" />
                  <span>Carregando opções de recrutamento da Torre...</span>
                </div>
              )}

              {/* 3 Cards de Escolha imediatamente após fechar a janela do Showdown */}
              {hasChoiceCards && (
                <div className="space-y-2.5 pt-1" data-testid="post-battle-3-choices">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold uppercase tracking-[0.06em] text-[#38C8E8]">
                      {isPartyFull
                        ? `Prévia das ${towerChoices.length} opções de reforço (equipe 6/6)`
                        : `Escolha 1 entre ${towerChoices.length} opções de Pokémon`}
                    </div>
                    <span className="text-[11px] text-[#8793A1]">
                      {canQuickPickChoice
                        ? 'Clique para recrutar agora e seguir para a Loja'
                        : 'Clique abaixo para abrir a tela de troca e Loja'}
                    </span>
                  </div>

                  {pickError && (
                    <div className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                      {pickError}
                    </div>
                  )}

                  <div
                    className={`grid grid-cols-1 gap-2.5 ${
                      towerChoices.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'
                    }`}
                  >
                    {towerChoices.map((choice) => {
                      const mon = choice.preview;
                      const isPickingThis = pickingChoiceId === choice.choiceId;
                      return (
                        <div
                          key={choice.choiceId}
                          className="rounded border border-[#28313C] hover:border-[#38C8E8]/70 bg-[#0B0E14] p-3 flex flex-col justify-between gap-2.5 transition-colors"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start gap-2.5">
                              <PostBattleSprite
                                dexNum={mon.dexNum}
                                species={mon.species}
                                spriteId={mon.spriteId}
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="text-sm font-bold text-[#F0F2F5] truncate">
                                  {mon.species}
                                </div>
                                <div className="flex flex-wrap items-center gap-1">
                                  {mon.types.map((t) => (
                                    <TypeBadge key={t} type={t} size="sm" />
                                  ))}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#A9B5C2] border-t border-[#1D2430] pt-1.5">
                              <span className="flex items-center gap-1 min-w-0 truncate">
                                {mon.item && (
                                  <ItemSprite
                                    name={mon.item}
                                    className="w-3.5 h-3.5 object-contain shrink-0"
                                    loading="lazy"
                                  />
                                )}
                                <span className="truncate">{mon.item || 'Sem item'}</span>
                              </span>
                              <span className="truncate text-[#38C8E8]">{mon.ability}</span>
                            </div>

                            <div className="grid grid-cols-2 gap-1">
                              {mon.moves.map((mv) => (
                                <div
                                  key={mv}
                                  className="px-1.5 py-0.5 rounded bg-[#141A24] border border-[#222B36] text-[10px] font-mono text-[#D7DFE8] truncate"
                                  title={mv}
                                >
                                  {mv}
                                </div>
                              ))}
                            </div>
                          </div>

                          {canQuickPickChoice && (
                            <button
                              type="button"
                              disabled={mutatingTowerRun || pickingChoiceId !== null}
                              onClick={async () => {
                                if (!onPickTowerChoice) return;
                                setPickError(null);
                                setPickingChoiceId(choice.choiceId);
                                const res = await onPickTowerChoice({
                                  choiceId: choice.choiceId,
                                });
                                setPickingChoiceId(null);
                                if (res && typeof res === 'object' && 'ok' in res && !res.ok) {
                                  setPickError(
                                    res.error || 'Não foi possível recrutar este Pokémon.'
                                  );
                                  return;
                                }
                                onCloseRef.current(false);
                              }}
                              className="w-full py-2 px-2.5 rounded text-xs font-semibold bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              {isPickingThis ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Recrutando...</span>
                                </>
                              ) : (
                                <span>Escolher {mon.species}</span>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Ações finais */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#28313C]">
                {resultSummary.mode === 'daily' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onCloseRef.current(false)}
                      className="px-3.5 py-2 rounded text-xs font-semibold text-[#F0F2F5] bg-[#1A2029] border border-[#28313C] hover:border-[#38C8E8] cursor-pointer"
                    >
                      Voltar ao Hub PvE
                    </button>
                    <button
                      type="button"
                      onClick={onRetry}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-semibold bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Jogar Novamente</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => onCloseRef.current(false)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold transition-colors cursor-pointer ${
                      canQuickPickChoice
                        ? 'bg-[#1A2029] text-[#F0F2F5] border border-[#28313C] hover:border-[#38C8E8] hover:text-[#38C8E8]'
                        : 'bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0]'
                    }`}
                  >
                    <span>
                      {resultSummary.tower?.needsRewardDraft
                        ? canQuickPickChoice
                          ? 'Ver Loja, Evoluções e Equipe antes'
                          : isPartyFull
                            ? 'Ir para Escolhas, Loja & Equipe'
                            : 'Abrir Escolhas & Loja da Torre'
                        : 'Voltar para a Torre'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-label={`Arena PvE: ${session.playerAName} contra ${session.playerBName}`}
      data-testid="pve-arena-modal"
    >
      <div
        className={`relative flex flex-col bg-[#080A0E] border border-[#28313C] overflow-hidden shadow-2xl transition-all ${
          isExpanded
            ? 'w-screen h-screen rounded-none'
            : 'w-full h-full sm:w-[95vw] sm:max-w-[1260px] sm:h-[90vh] sm:rounded-md'
        }`}
      >
        {/* HUD superior discreto */}
        <header className="h-12 px-3 sm:px-4 bg-[#11151B] border-b border-[#28313C] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Swords className="w-4 h-4 text-[#38C8E8] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-semibold text-[#F0F2F5] truncate">
                {session.playerAName}{' '}
                <span className="text-[#8793A1] font-normal">vs</span>{' '}
                {session.playerBName}
              </div>
              <div className="text-[11px] font-mono text-[#8793A1] truncate">
                {session.formatLabel}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? 'Ativar áudio da batalha' : 'Silenciar áudio da batalha'}
              className="p-2 rounded text-[#8793A1] hover:text-[#F0F2F5] hover:bg-[#1A2029] transition-colors cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-label={isExpanded ? 'Restaurar tamanho da arena' : 'Expandir arena em tela cheia'}
              className="hidden sm:inline-flex p-2 rounded text-[#8793A1] hover:text-[#F0F2F5] hover:bg-[#1A2029] transition-colors cursor-pointer"
            >
              {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleRequestClose}
              data-testid="pve-arena-close-btn"
              aria-label={
                resultSummary
                  ? session.mode === 'tower'
                    ? 'Fechar arena e voltar à Torre'
                    : 'Fechar arena e ver resultado'
                  : 'Sair da arena PvE'
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-semibold transition-all cursor-pointer ${
                resultSummary
                  ? 'gls-rainbow-close-blink border-2'
                  : 'text-[#F0F2F5] bg-[#1A2029] border border-[#28313C] hover:border-[#38C8E8] hover:text-[#38C8E8]'
              }`}
            >
              <X className="w-3.5 h-3.5" />
              <span>{resultSummary ? 'Fechar' : 'Sair'}</span>
            </button>
          </div>
        </header>

        {/* Faixa discreta de confirmação após o fim da batalha (sem botão redundante) */}
        {showArenaEndBar && resultSummary && (
          <div
            data-testid="pve-arena-end-banner"
            className={`px-3 sm:px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 border-b shrink-0 ${
              resultSummary.playerWon
                ? 'bg-emerald-950/95 border-emerald-700/75 text-emerald-100'
                : 'bg-rose-950/95 border-rose-700/75 text-rose-100'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {resultSummary.playerWon ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span className="truncate">
                {resultSummary.playerWon
                  ? resultSummary.mode === 'tower'
                    ? `Vitória confirmada! (${resultSummary.turns} turnos · ${resultSummary.playerRemaining} Pokémon restantes)`
                    : `Vitória confirmada! (${resultSummary.turns} turnos)`
                  : `Batalha encerrada · Derrota em ${resultSummary.turns} turnos.`}
              </span>
            </div>
          </div>
        )}

        {/* Área do iframe Pokémon Showdown */}
        <div className="relative flex-1 bg-[#020617] min-h-0">
          {isLoadingFrame && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#080A0E]">
              <GlsGeoLoader />
              <div className="text-xs font-mono text-[#8793A1]">
                Conectando à arena Pokémon Showdown...
              </div>
            </div>
          )}

          <iframe
            ref={iframeRef}
            key={session.sessionId}
            src={session.battleUrl}
            title={`Arena Pokémon Showdown PvE - ${session.title}`}
            className="w-full h-full border-0 block"
            onLoad={() => {
              window.setTimeout(() => setIsLoadingFrame(false), 600);
            }}
          />

          {/* Confirmação de desistência ao sair antes do fim */}
          {confirmExitOpen && !resultSummary && (
            <div className="absolute inset-0 z-20 bg-black/75 flex items-center justify-center p-4">
              <div className="w-full max-w-sm bg-[#11151B] border border-[#28313C] rounded p-5 space-y-4">
                <h3
                  className="text-base font-bold text-[#F0F2F5]"
                  style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                >
                  Encerrar batalha em andamento?
                </h3>
                <p className="text-xs text-[#8793A1] leading-relaxed">
                  {session.mode === 'tower'
                    ? 'Sair agora conta como derrota e encerra a escalada atual da Torre Roguelike.'
                    : 'Sair agora encerra esta partida por desistência. Você poderá iniciar uma nova batalha quando quiser.'}
                </p>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setConfirmExitOpen(false)}
                    className="px-3.5 py-2 rounded text-xs font-semibold text-[#F0F2F5] bg-[#1A2029] border border-[#28313C] hover:border-[#38C8E8] cursor-pointer"
                  >
                    Continuar Batalha
                  </button>
                  <button
                    type="button"
                    onClick={() => onClose(true)}
                    className="px-3.5 py-2 rounded text-xs font-semibold text-white bg-red-600 hover:bg-red-500 cursor-pointer"
                  >
                    Desistir e Sair
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
