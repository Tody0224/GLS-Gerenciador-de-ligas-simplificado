/**
 * Cliente WebSocket leve para conectar diretamente ao ShowdownLocalServer
 * em `/showdown/websocket` sem depender do iframe do cliente web do Showdown.
 */

export type BattleConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'closed' | 'error';

export interface ShowdownBattleClientOptions {
  roomId: string;
  playerNick: string;
  onChunk: (roomChunk: string) => void;
  onStatusChange?: (status: BattleConnectionStatus, detail?: string) => void;
}

export function buildShowdownWsUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/showdown/websocket`;
}

export class ShowdownBattleClient {
  private ws: WebSocket | null = null;
  private closedByUser = false;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private joined = false;

  constructor(private readonly options: ShowdownBattleClientOptions) {}

  connect(): void {
    this.closedByUser = false;
    this.openSocket();
  }

  private openSocket(): void {
    if (this.closedByUser) return;
    this.joined = false;
    this.options.onStatusChange?.(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');

    let ws: WebSocket;
    try {
      ws = new WebSocket(buildShowdownWsUrl());
    } catch {
      this.options.onStatusChange?.('error', 'Não foi possível abrir conexão com a arena.');
      this.scheduleReconnect();
      return;
    }

    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempts = 0;
      const safeNick = this.options.playerNick.replace(/[|,\r\n]/g, '').trim().slice(0, 18);
      if (safeNick) {
        this.sendRaw(`|/trn ${safeNick},0,`);
      }
      this.sendRaw(`|/join ${this.options.roomId}`);
      this.joined = true;
      this.options.onStatusChange?.('connected');
    };

    ws.onmessage = (event) => {
      const payload = typeof event.data === 'string' ? event.data : '';
      if (!payload) return;
      this.handlePacket(payload);
    };

    ws.onerror = () => {
      if (!this.closedByUser) {
        this.options.onStatusChange?.('error', 'Conexão instável com a arena.');
      }
    };

    ws.onclose = () => {
      this.ws = null;
      this.joined = false;
      if (this.closedByUser) {
        this.options.onStatusChange?.('closed');
        return;
      }
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    if (this.closedByUser || this.reconnectTimer !== null) return;
    this.reconnectAttempts += 1;
    const delayMs = Math.min(4000, 600 * this.reconnectAttempts);
    this.options.onStatusChange?.('reconnecting');
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, delayMs);
  }

  private handlePacket(packet: string): void {
    const lines = packet.split('\n');
    let targetRoom = '';
    let startIdx = 0;

    if (lines[0]?.startsWith('>')) {
      targetRoom = lines[0].slice(1).trim();
      startIdx = 1;
    }

    if (targetRoom && targetRoom !== this.options.roomId) {
      return;
    }

    const body = lines.slice(startIdx).join('\n');
    if (!body.trim()) return;

    if (targetRoom === this.options.roomId) {
      this.options.onChunk(body);
      return;
    }

    // Sem prefixo >roomId: ignora pacotes globais como challstr/formats,
    // mas reenvia /join se ainda não estivermos na sala após updateuser.
    if (!this.joined && body.includes('|updateuser|')) {
      this.sendRaw(`|/join ${this.options.roomId}`);
      this.joined = true;
    }
  }

  private sendRaw(frame: string): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(frame);
    return true;
  }

  sendChoice(choice: string): boolean {
    const clean = choice.trim();
    if (!clean) return false;
    return this.sendRaw(`${this.options.roomId}|/choose ${clean}`);
  }

  sendUndo(): boolean {
    return this.sendRaw(`${this.options.roomId}|/undo`);
  }

  sendForfeit(): boolean {
    return this.sendRaw(`${this.options.roomId}|/forfeit`);
  }

  disconnect(): void {
    this.closedByUser = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.sendRaw(`|/leave ${this.options.roomId}`);
      } catch {
        // Ignora erro ao sair
      }
      try {
        this.ws.close();
      } catch {
        // Ignora erro ao fechar
      }
      this.ws = null;
    }
    this.options.onStatusChange?.('closed');
  }
}
