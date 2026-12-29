/**
 * Leitor puro do protocolo de batalha do Pokémon Showdown.
 * Recebe linhas "|comando|args" e produz um estado simples para a tela própria da batalha.
 * O motor continua sendo o do Showdown; aqui só interpretamos o que ele envia.
 */

export type BattleSideId = 'p1' | 'p2';

export interface BattleMon {
  /** Apelido exibido (ex.: "Garchomp"). */
  name: string;
  /** Espécie/forma (ex.: "Landorus-Therian"). */
  species: string;
  level: number;
  /** HP em porcentagem (0–100). */
  hpPercent: number;
  fainted: boolean;
  status: string | null;
  boosts: Record<string, number>;
  shiny: boolean;
}

export interface BattleSideState {
  id: BattleSideId;
  playerName: string;
  /** Posição ativa -> Pokémon (a, b em duplas). */
  active: Partial<Record<'a' | 'b', BattleMon>>;
}

export interface BattleState {
  turn: number;
  weather: string | null;
  terrain: string | null;
  winner: string | null;
  sides: Record<BattleSideId, BattleSideState>;
  /** Frases curtas em PT-BR para a caixa de texto. */
  log: string[];
}

export function createBattleState(): BattleState {
  return {
    turn: 0,
    weather: null,
    terrain: null,
    winner: null,
    sides: {
      p1: { id: 'p1', playerName: '', active: {} },
      p2: { id: 'p2', playerName: '', active: {} },
    },
    log: [],
  };
}

interface Ident {
  side: BattleSideId;
  slot: 'a' | 'b';
  name: string;
}

/** "p1a: Garchomp" -> { side: 'p1', slot: 'a', name: 'Garchomp' } */
export function parseIdent(raw: string): Ident | null {
  const match = /^(p[12])([ab])?: (.+)$/.exec(raw.trim());
  if (!match) return null;
  return { side: match[1] as BattleSideId, slot: (match[2] as 'a' | 'b') ?? 'a', name: match[3] };
}

/** "Garchomp, L50, M, shiny" -> espécie, nível e brilho. */
export function parseDetails(details: string): { species: string; level: number; shiny: boolean } {
  const parts = details.split(',').map((p) => p.trim());
  const species = parts[0] ?? '';
  const levelPart = parts.find((p) => /^L\d+$/.test(p));
  return {
    species,
    level: levelPart ? Number(levelPart.slice(1)) : 100,
    shiny: parts.includes('shiny'),
  };
}

/** "75/100", "0 fnt", "50/100 par" -> porcentagem, derrotado e status. */
export function parseCondition(raw: string): { hpPercent: number; fainted: boolean; status: string | null } {
  const [hpPart, statusPart] = raw.trim().split(' ');
  if (hpPart === '0') return { hpPercent: 0, fainted: true, status: null };
  const [cur, max] = hpPart.split('/').map(Number);
  const hpPercent = max ? Math.max(0, Math.min(100, Math.round((cur / max) * 100))) : 100;
  return { hpPercent, fainted: false, status: statusPart && statusPart !== 'fnt' ? statusPart : null };
}

function withMon(state: BattleState, ident: Ident, update: (mon: BattleMon) => BattleMon): BattleState {
  const mon = state.sides[ident.side].active[ident.slot];
  if (!mon) return state;
  return {
    ...state,
    sides: {
      ...state.sides,
      [ident.side]: {
        ...state.sides[ident.side],
        active: { ...state.sides[ident.side].active, [ident.slot]: update(mon) },
      },
    },
  };
}

const pushLog = (state: BattleState, text: string): BattleState => ({
  ...state,
  log: [...state.log, text].slice(-60),
});

const STATUS_TEXT: Record<string, string> = {
  par: 'paralisado',
  brn: 'queimado',
  psn: 'envenenado',
  tox: 'gravemente envenenado',
  slp: 'adormecido',
  frz: 'congelado',
};

/** Aplica UMA linha do protocolo ao estado e devolve o novo estado. */
export function applyBattleLine(state: BattleState, line: string): BattleState {
  if (!line.startsWith('|')) return state;
  const [, cmd, ...args] = line.split('|');

  switch (cmd) {
    case 'player': {
      const [side, name] = args;
      if (side !== 'p1' && side !== 'p2') return state;
      return {
        ...state,
        sides: { ...state.sides, [side]: { ...state.sides[side], playerName: name ?? '' } },
      };
    }
    case 'switch':
    case 'drag': {
      const ident = parseIdent(args[0] ?? '');
      if (!ident) return state;
      const { species, level, shiny } = parseDetails(args[1] ?? '');
      const cond = parseCondition(args[2] ?? '100/100');
      const mon: BattleMon = {
        name: ident.name,
        species,
        level,
        hpPercent: cond.hpPercent,
        fainted: cond.fainted,
        status: cond.status,
        boosts: {},
        shiny,
      };
      const next: BattleState = {
        ...state,
        sides: {
          ...state.sides,
          [ident.side]: {
            ...state.sides[ident.side],
            active: { ...state.sides[ident.side].active, [ident.slot]: mon },
          },
        },
      };
      return pushLog(next, `${state.sides[ident.side].playerName || ident.side} enviou ${ident.name}!`);
    }
    case 'move': {
      const ident = parseIdent(args[0] ?? '');
      return ident ? pushLog(state, `${ident.name} usou ${args[1]}!`) : state;
    }
    case '-damage':
    case '-heal': {
      const ident = parseIdent(args[0] ?? '');
      if (!ident) return state;
      const cond = parseCondition(args[1] ?? '100/100');
      return withMon(state, ident, (m) => ({
        ...m,
        hpPercent: cond.hpPercent,
        fainted: cond.fainted,
        status: cond.fainted ? null : cond.status ?? m.status,
      }));
    }
    case 'faint': {
      const ident = parseIdent(args[0] ?? '');
      if (!ident) return state;
      const next = withMon(state, ident, (m) => ({ ...m, hpPercent: 0, fainted: true, status: null }));
      return pushLog(next, `${ident.name} desmaiou!`);
    }
    case '-status': {
      const ident = parseIdent(args[0] ?? '');
      if (!ident) return state;
      const status = args[1] ?? '';
      const next = withMon(state, ident, (m) => ({ ...m, status }));
      return pushLog(next, `${ident.name} ficou ${STATUS_TEXT[status] ?? status}!`);
    }
    case '-curestatus': {
      const ident = parseIdent(args[0] ?? '');
      return ident ? withMon(state, ident, (m) => ({ ...m, status: null })) : state;
    }
    case '-boost':
    case '-unboost': {
      const ident = parseIdent(args[0] ?? '');
      if (!ident) return state;
      const stat = args[1] ?? '';
      const amount = Number(args[2] ?? 0) * (cmd === '-unboost' ? -1 : 1);
      return withMon(state, ident, (m) => ({
        ...m,
        boosts: { ...m.boosts, [stat]: Math.max(-6, Math.min(6, (m.boosts[stat] ?? 0) + amount)) },
      }));
    }
    case '-weather': {
      const weather = args[0] === 'none' ? null : args[0] ?? null;
      return { ...state, weather };
    }
    case '-fieldstart':
    case '-fieldend': {
      const name = (args[0] ?? '').replace(/^move: /, '');
      if (!/Terrain$/.test(name)) return state;
      return { ...state, terrain: cmd === '-fieldstart' ? name : null };
    }
    case '-supereffective': {
      const ident = parseIdent(args[0] ?? '');
      return ident ? pushLog(state, 'Foi super efetivo!') : state;
    }
    case '-resisted':
      return pushLog(state, 'Não foi muito efetivo...');
    case '-crit':
      return pushLog(state, 'Um golpe crítico!');
    case '-immune': {
      const ident = parseIdent(args[0] ?? '');
      return ident ? pushLog(state, `Não afeta ${ident.name}...`) : state;
    }
    case 'turn':
      return { ...state, turn: Number(args[0] ?? state.turn) };
    case 'win':
      return pushLog({ ...state, winner: args[0] ?? null }, `${args[0]} venceu a batalha!`);
    default:
      return state;
  }
}

/** Aplica um bloco de texto (várias linhas) de uma vez. */
export function applyBattleChunk(state: BattleState, chunk: string): BattleState {
  return chunk
    .split('\n')
    .reduce((acc, line) => applyBattleLine(acc, line), state);
}
