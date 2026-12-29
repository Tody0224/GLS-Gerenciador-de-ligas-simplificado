/**
 * Leitor puro do protocolo de batalha do Pokémon Showdown.
 * Recebe linhas "|comando|args" e produz um estado estruturado para a Arena 2D HD.
 * O motor continua sendo o do Showdown; aqui só interpretamos o que ele envia.
 */

export type BattleSideId = 'p1' | 'p2';
export type BattleSlotId = 'a' | 'b';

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
  teraType?: string | null;
}

export interface BattleRosterSlot {
  species: string;
  level: number;
  fainted: boolean;
  status: string | null;
  hpPercent: number;
}

export interface BattleSideState {
  id: BattleSideId;
  playerName: string;
  /** Posição ativa -> Pokémon (a em singles; a e b em duplas). */
  active: Partial<Record<BattleSlotId, BattleMon>>;
  /** Condições de lado (Stealth Rock, Spikes, Reflect, Tailwind, etc.). */
  sideConditions: string[];
  /** Prévia do time conhecido via |poke| ou entradas em campo. */
  roster: BattleRosterSlot[];
}

export interface BattleRequestMove {
  move: string;
  id: string;
  pp: number;
  maxpp: number;
  target: string;
  disabled?: boolean | string;
}

export interface BattleRequestActive {
  moves: BattleRequestMove[];
  trapped?: boolean;
  maybeTrapped?: boolean;
  canMegaEvo?: boolean;
  canTerastallize?: string;
  canZMove?: Array<{ move: string; target: string } | null>;
}

export interface BattleRequestPokemon {
  ident: string;
  details: string;
  condition: string;
  active: boolean;
  stats: Record<string, number>;
  moves: string[];
  baseAbility: string;
  item: string;
  ability?: string;
  teraType?: string;
  /** Campos derivados para facilitar a UI */
  name: string;
  species: string;
  level: number;
  hpPercent: number;
  hpText: string;
  fainted: boolean;
  status: string | null;
  shiny: boolean;
}

export interface BattleRequest {
  rqid?: number;
  wait?: boolean;
  teamPreview?: boolean;
  maxTeamSize?: number;
  forceSwitch?: boolean[];
  active?: Array<BattleRequestActive | null>;
  side: {
    name: string;
    id: BattleSideId;
    pokemon: BattleRequestPokemon[];
  };
}

export interface BattleHitFeedback {
  id: number;
  targetSide: BattleSideId;
  targetSlot: BattleSlotId;
  kind: 'damage' | 'heal' | 'super' | 'resist' | 'crit' | 'immune';
  label?: string;
}

export interface BattleState {
  turn: number;
  gametype: 'singles' | 'doubles';
  weather: string | null;
  terrain: string | null;
  winner: string | null;
  tied: boolean;
  sides: Record<BattleSideId, BattleSideState>;
  /** Frases curtas em PT-BR para a caixa de texto. */
  log: string[];
  /** Último |request| recebido para o jogador local. */
  request: BattleRequest | null;
  /** Último feedback visual de impacto para animações no cenário. */
  lastFeedback: BattleHitFeedback | null;
  /** Contador monotônico de eventos visuais. */
  eventSeq: number;
}

export function createBattleState(): BattleState {
  return {
    turn: 0,
    gametype: 'singles',
    weather: null,
    terrain: null,
    winner: null,
    tied: false,
    sides: {
      p1: { id: 'p1', playerName: '', active: {}, sideConditions: [], roster: [] },
      p2: { id: 'p2', playerName: '', active: {}, sideConditions: [], roster: [] },
    },
    log: [],
    request: null,
    lastFeedback: null,
    eventSeq: 0,
  };
}

export interface Ident {
  side: BattleSideId;
  slot: BattleSlotId;
  name: string;
}

/** "p1a: Garchomp" -> { side: 'p1', slot: 'a', name: 'Garchomp' } */
export function parseIdent(raw: string): Ident | null {
  const match = /^(p[12])([ab])?: (.+)$/.exec(raw.trim());
  if (!match) return null;
  return { side: match[1] as BattleSideId, slot: (match[2] as BattleSlotId) ?? 'a', name: match[3] };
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
export function parseCondition(raw: string): {
  hpPercent: number;
  hpText: string;
  fainted: boolean;
  status: string | null;
} {
  const trimmed = raw.trim();
  const [hpPart = '100/100', statusPart] = trimmed.split(' ');
  if (hpPart === '0' || statusPart === 'fnt') {
    return { hpPercent: 0, hpText: '0/0', fainted: true, status: null };
  }
  const [cur, max] = hpPart.split('/').map(Number);
  const hpPercent = max ? Math.max(0, Math.min(100, Math.round((cur / max) * 100))) : 100;
  return {
    hpPercent,
    hpText: max ? `${cur}/${max}` : `${hpPercent}%`,
    fainted: false,
    status: statusPart && statusPart !== 'fnt' ? statusPart : null,
  };
}

/** Interpreta o JSON de |request|{...} vindo do servidor do Showdown. */
export function parseBattleRequest(rawJson: string): BattleRequest | null {
  if (!rawJson || !rawJson.trim()) return null;
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || !parsed.side) return null;
    const rawPokemon: Array<Record<string, unknown>> = Array.isArray(parsed.side.pokemon)
      ? parsed.side.pokemon
      : [];
    const pokemon: BattleRequestPokemon[] = rawPokemon.map((p) => {
      const identStr = String(p.ident ?? '');
      const detailsStr = String(p.details ?? '');
      const conditionStr = String(p.condition ?? '100/100');
      const ident = parseIdent(identStr);
      const det = parseDetails(detailsStr);
      const cond = parseCondition(conditionStr);
      return {
        ident: identStr,
        details: detailsStr,
        condition: conditionStr,
        active: Boolean(p.active),
        stats: (p.stats as Record<string, number>) ?? {},
        moves: Array.isArray(p.moves) ? p.moves.map(String) : [],
        baseAbility: String(p.baseAbility ?? p.ability ?? ''),
        ability: p.ability ? String(p.ability) : undefined,
        item: String(p.item ?? ''),
        teraType: p.teraType ? String(p.teraType) : undefined,
        name: ident?.name || det.species,
        species: det.species,
        level: det.level,
        hpPercent: cond.hpPercent,
        hpText: cond.hpText,
        fainted: cond.fainted,
        status: cond.status,
        shiny: det.shiny,
      };
    });

    return {
      rqid: typeof parsed.rqid === 'number' ? parsed.rqid : undefined,
      wait: Boolean(parsed.wait),
      teamPreview: Boolean(parsed.teamPreview),
      maxTeamSize: typeof parsed.maxTeamSize === 'number' ? parsed.maxTeamSize : undefined,
      forceSwitch: Array.isArray(parsed.forceSwitch) ? parsed.forceSwitch.map(Boolean) : undefined,
      active: Array.isArray(parsed.active) ? parsed.active : undefined,
      side: {
        name: String(parsed.side.name ?? ''),
        id: parsed.side.id === 'p2' ? 'p2' : 'p1',
        pokemon,
      },
    };
  } catch {
    return null;
  }
}

function withMon(state: BattleState, ident: Ident, update: (mon: BattleMon) => BattleMon): BattleState {
  const mon = state.sides[ident.side].active[ident.slot];
  if (!mon) return state;
  const updated = update(mon);
  const roster = state.sides[ident.side].roster.map((entry) =>
    entry.species === updated.species
      ? { ...entry, fainted: updated.fainted, status: updated.status, hpPercent: updated.hpPercent }
      : entry,
  );
  return {
    ...state,
    sides: {
      ...state.sides,
      [ident.side]: {
        ...state.sides[ident.side],
        active: { ...state.sides[ident.side].active, [ident.slot]: updated },
        roster,
      },
    },
  };
}

const pushLog = (state: BattleState, text: string): BattleState => ({
  ...state,
  log: [...state.log, text].slice(-80),
});

const withFeedback = (
  state: BattleState,
  targetSide: BattleSideId,
  targetSlot: BattleSlotId,
  kind: BattleHitFeedback['kind'],
  label?: string,
): BattleState => {
  const nextSeq = state.eventSeq + 1;
  return {
    ...state,
    eventSeq: nextSeq,
    lastFeedback: { id: nextSeq, targetSide, targetSlot, kind, label },
  };
};

const STATUS_TEXT: Record<string, string> = {
  par: 'paralisado',
  brn: 'queimado',
  psn: 'envenenado',
  tox: 'gravemente envenenado',
  slp: 'adormecido',
  frz: 'congelado',
};

const SIDE_CONDITION_LABEL: Record<string, string> = {
  'Stealth Rock': 'Stealth Rock',
  Spikes: 'Spikes',
  'Toxic Spikes': 'Toxic Spikes',
  'Sticky Web': 'Sticky Web',
  Reflect: 'Reflect',
  'Light Screen': 'Light Screen',
  'Aurora Veil': 'Aurora Veil',
  Tailwind: 'Tailwind',
};

function cleanEffectName(raw: string): string {
  return raw.replace(/^(move|ability|item|status):\s*/i, '').trim();
}

/** Aplica UMA linha do protocolo ao estado e devolve o novo estado. */
export function applyBattleLine(state: BattleState, line: string): BattleState {
  if (!line.startsWith('|')) return state;
  const [, cmd, ...args] = line.split('|');

  switch (cmd) {
    case 'gametype': {
      const mode = (args[0] ?? '').toLowerCase();
      return { ...state, gametype: mode === 'doubles' ? 'doubles' : 'singles' };
    }
    case 'player': {
      const [side, name] = args;
      if (side !== 'p1' && side !== 'p2') return state;
      return {
        ...state,
        sides: { ...state.sides, [side]: { ...state.sides[side], playerName: name ?? '' } },
      };
    }
    case 'poke': {
      const side = args[0];
      if (side !== 'p1' && side !== 'p2') return state;
      const det = parseDetails(args[1] ?? '');
      if (!det.species) return state;
      const existing = state.sides[side].roster;
      if (existing.some((r) => r.species === det.species)) return state;
      return {
        ...state,
        sides: {
          ...state.sides,
          [side]: {
            ...state.sides[side],
            roster: [
              ...existing,
              { species: det.species, level: det.level, fainted: false, status: null, hpPercent: 100 },
            ],
          },
        },
      };
    }
    case 'request': {
      const rawJson = args.join('|');
      const req = parseBattleRequest(rawJson);
      if (!req) return state;
      return { ...state, request: req };
    }
    case 'switch':
    case 'drag':
    case 'replace': {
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
      const prevRoster = state.sides[ident.side].roster;
      const hasSpecies = prevRoster.some((r) => r.species === species);
      const nextRoster = hasSpecies
        ? prevRoster.map((r) =>
            r.species === species
              ? { ...r, fainted: cond.fainted, status: cond.status, hpPercent: cond.hpPercent }
              : r,
          )
        : [
            ...prevRoster,
            { species, level, fainted: cond.fainted, status: cond.status, hpPercent: cond.hpPercent },
          ];
      const next: BattleState = {
        ...state,
        gametype: ident.slot === 'b' ? 'doubles' : state.gametype,
        sides: {
          ...state.sides,
          [ident.side]: {
            ...state.sides[ident.side],
            active: { ...state.sides[ident.side].active, [ident.slot]: mon },
            roster: nextRoster,
          },
        },
      };
      if (cmd === 'replace') return next;
      return pushLog(next, `${state.sides[ident.side].playerName || ident.side} enviou ${ident.name}!`);
    }
    case 'detailschange':
    case '-formechange': {
      const ident = parseIdent(args[0] ?? '');
      if (!ident) return state;
      const { species, level, shiny } = parseDetails(args[1] ?? '');
      if (!species) return state;
      return withMon(state, ident, (m) => ({
        ...m,
        species,
        level: level || m.level,
        shiny: shiny || m.shiny,
      }));
    }
    case '-mega': {
      const ident = parseIdent(args[0] ?? '');
      return ident ? pushLog(state, `${ident.name} Mega Evoluiu!`) : state;
    }
    case '-terastallize': {
      const ident = parseIdent(args[0] ?? '');
      const teraType = args[1] ?? '';
      if (!ident) return state;
      const next = withMon(state, ident, (m) => ({ ...m, teraType }));
      return pushLog(next, `${ident.name} ativou Terastallize (${teraType})!`);
    }
    case 'move': {
      const ident = parseIdent(args[0] ?? '');
      return ident ? pushLog(state, `${ident.name} usou ${args[1]}!`) : state;
    }
    case '-damage': {
      const ident = parseIdent(args[0] ?? '');
      if (!ident) return state;
      const cond = parseCondition(args[1] ?? '100/100');
      const next = withMon(state, ident, (m) => ({
        ...m,
        hpPercent: cond.hpPercent,
        fainted: cond.fainted,
        status: cond.fainted ? null : cond.status ?? m.status,
      }));
      return withFeedback(next, ident.side, ident.slot, 'damage');
    }
    case '-heal': {
      const ident = parseIdent(args[0] ?? '');
      if (!ident) return state;
      const cond = parseCondition(args[1] ?? '100/100');
      const next = withMon(state, ident, (m) => ({
        ...m,
        hpPercent: cond.hpPercent,
        fainted: cond.fainted,
        status: cond.fainted ? null : cond.status ?? m.status,
      }));
      return withFeedback(next, ident.side, ident.slot, 'heal');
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
    case '-clearboost':
    case '-clearallboost': {
      if (cmd === '-clearallboost') {
        const clearSide = (side: BattleSideState): BattleSideState => ({
          ...side,
          active: Object.fromEntries(
            Object.entries(side.active).map(([k, v]) => [k, v ? { ...v, boosts: {} } : v]),
          ),
        });
        return {
          ...state,
          sides: { p1: clearSide(state.sides.p1), p2: clearSide(state.sides.p2) },
        };
      }
      const ident = parseIdent(args[0] ?? '');
      return ident ? withMon(state, ident, (m) => ({ ...m, boosts: {} })) : state;
    }
    case '-weather': {
      const weather = args[0] === 'none' ? null : args[0] ?? null;
      return { ...state, weather };
    }
    case '-fieldstart':
    case '-fieldend': {
      const name = cleanEffectName(args[0] ?? '');
      if (!/Terrain$/i.test(name)) return state;
      return { ...state, terrain: cmd === '-fieldstart' ? name : null };
    }
    case '-sidestart':
    case '-sideend': {
      const sideMatch = /^(p[12])/.exec((args[0] ?? '').trim());
      if (!sideMatch) return state;
      const sideId = sideMatch[1] as BattleSideId;
      const condName = cleanEffectName(args[1] ?? '');
      const label = SIDE_CONDITION_LABEL[condName] ?? condName;
      if (!label) return state;
      const prev = state.sides[sideId].sideConditions;
      const nextConds =
        cmd === '-sidestart'
          ? prev.includes(label)
            ? prev
            : [...prev, label]
          : prev.filter((c) => c !== label);
      return {
        ...state,
        sides: {
          ...state.sides,
          [sideId]: { ...state.sides[sideId], sideConditions: nextConds },
        },
      };
    }
    case '-supereffective': {
      const ident = parseIdent(args[0] ?? '');
      if (!ident) return state;
      return pushLog(
        withFeedback(state, ident.side, ident.slot, 'super', 'Super efetivo!'),
        'Foi super efetivo!',
      );
    }
    case '-resisted': {
      const ident = parseIdent(args[0] ?? '');
      const next = ident
        ? withFeedback(state, ident.side, ident.slot, 'resist', 'Pouco efetivo')
        : state;
      return pushLog(next, 'Não foi muito efetivo...');
    }
    case '-crit': {
      const ident = parseIdent(args[0] ?? '');
      const next = ident ? withFeedback(state, ident.side, ident.slot, 'crit', 'Crítico!') : state;
      return pushLog(next, 'Um golpe crítico!');
    }
    case '-immune': {
      const ident = parseIdent(args[0] ?? '');
      if (!ident) return state;
      return pushLog(
        withFeedback(state, ident.side, ident.slot, 'immune', 'Imune'),
        `Não afeta ${ident.name}...`,
      );
    }
    case '-miss': {
      const ident = parseIdent(args[0] ?? '');
      return ident ? pushLog(state, `${ident.name} errou o golpe!`) : state;
    }
    case 'cant': {
      const ident = parseIdent(args[0] ?? '');
      const reason = cleanEffectName(args[1] ?? '');
      return ident ? pushLog(state, `${ident.name} não pôde agir (${reason || 'impedido'}).`) : state;
    }
    case 'turn':
      return { ...state, turn: Number(args[0] ?? state.turn) };
    case 'win':
      return pushLog({ ...state, winner: args[0] ?? null, request: null }, `${args[0]} venceu a batalha!`);
    case 'tie':
      return pushLog({ ...state, tied: true, request: null }, 'A batalha terminou em empate!');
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

/** Retorna true quando o golpe exige escolha de alvo manual em Doubles. */
export function moveNeedsTargetInDoubles(target: string): boolean {
  return (
    target === 'normal' ||
    target === 'any' ||
    target === 'adjacentFoe' ||
    target === 'adjacentAlly' ||
    target === 'adjacentAllyOrSelf'
  );
}
