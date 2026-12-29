import React, { useEffect, useRef, useState } from 'react';
import { ScrollText, Wifi, WifiOff } from 'lucide-react';
import {
  applyBattleChunk,
  BattleState,
  createBattleState,
} from '../../domain/battle/showdownProtocol';
import {
  BattleConnectionStatus,
  ShowdownBattleClient,
} from '../../services/battle/showdownBattleClient';
import { BattleScene, pickArenaThemeForFloor } from './BattleScene';
import { BattleControls } from './BattleControls';

interface NativeBattleArenaProps {
  roomId: string;
  playerNick: string;
  floorNumber?: number | null;
  onBattleEnded?: (winner: string | null) => void;
}

export const NativeBattleArena: React.FC<NativeBattleArenaProps> = ({
  roomId,
  playerNick,
  floorNumber,
  onBattleEnded,
}) => {
  const [battleState, setBattleState] = useState<BattleState>(() => createBattleState());
  const [connStatus, setConnStatus] = useState<BattleConnectionStatus>('connecting');
  const [submittedRqid, setSubmittedRqid] = useState<number | null>(null);
  const [showLog, setShowLog] = useState(false);

  const clientRef = useRef<ShowdownBattleClient | null>(null);
  const endedNotifiedRef = useRef(false);

  useEffect(() => {
    setBattleState(createBattleState());
    setSubmittedRqid(null);
    endedNotifiedRef.current = false;

    const client = new ShowdownBattleClient({
      roomId,
      playerNick,
      onChunk: (chunk) => {
        setBattleState((prev) => applyBattleChunk(prev, chunk));
      },
      onStatusChange: (status) => {
        setConnStatus(status);
      },
    });

    clientRef.current = client;
    client.connect();

    return () => {
      client.disconnect();
      clientRef.current = null;
    };
  }, [roomId, playerNick]);

  useEffect(() => {
    if ((battleState.winner || battleState.tied) && !endedNotifiedRef.current) {
      endedNotifiedRef.current = true;
      onBattleEnded?.(battleState.winner);
    }
  }, [battleState.winner, battleState.tied, onBattleEnded]);

  const handleSendChoice = (choice: string) => {
    const ok = clientRef.current?.sendChoice(choice);
    if (ok && battleState.request?.rqid !== undefined) {
      setSubmittedRqid(battleState.request.rqid);
    }
  };

  const handleSendUndo = () => {
    if (clientRef.current?.sendUndo()) {
      setSubmittedRqid(null);
    }
  };

  const viewer = battleState.request?.side.id ?? 'p1';
  const theme = pickArenaThemeForFloor(floorNumber);

  return (
    <div
      data-testid="native-battle-arena"
      className="h-full w-full overflow-y-auto bg-[#060911] p-3 sm:p-4 flex flex-col gap-3 max-w-5xl mx-auto"
    >
      {/* Status compacto de conexão + histórico */}
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
        <span
          className={`inline-flex items-center gap-1.5 ${
            connStatus === 'connected'
              ? 'text-emerald-300'
              : connStatus === 'error'
                ? 'text-red-300'
                : 'text-amber-300'
          }`}
        >
          {connStatus === 'connected' ? (
            <Wifi className="w-3.5 h-3.5" />
          ) : (
            <WifiOff className="w-3.5 h-3.5" />
          )}
          {connStatus === 'connected'
            ? 'Arena 2D HD conectada'
            : connStatus === 'reconnecting'
              ? 'Reconectando...'
              : 'Conectando à arena...'}
        </span>

        <button
          type="button"
          onClick={() => setShowLog((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#28313C] bg-[#0D1117] text-[#C3CCD6] hover:text-white cursor-pointer"
        >
          <ScrollText className="w-3.5 h-3.5" />
          {showLog ? 'Ocultar histórico' : 'Histórico'}
        </button>
      </div>

      {/* Cenário 2D HD */}
      <BattleScene state={battleState} viewer={viewer} theme={theme} />

      {/* Controles interativos */}
      <BattleControls
        state={battleState}
        request={battleState.request}
        submittedRqid={submittedRqid}
        onSendChoice={handleSendChoice}
        onSendUndo={handleSendUndo}
      />

      {/* Histórico opcional sob demanda */}
      {showLog && (
        <div className="rounded-xl border border-[#28313C] bg-[#0B0E14] p-3 max-h-40 overflow-y-auto space-y-1 text-xs text-[#C3CCD6]">
          {battleState.log.length === 0 ? (
            <div className="text-[#6E7C8C]">Nenhum evento ainda.</div>
          ) : (
            battleState.log.map((entry, idx) => (
              <div key={idx} className="leading-snug">
                {entry}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
