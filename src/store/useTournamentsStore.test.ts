import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockStorage = vi.hoisted(() => {
  const map = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  });
  return storage;
});

import { useAuthStore } from './useAuthStore';
import { useTournamentsStore } from './useTournamentsStore';
import type { Regulation } from '../domain/models/regulation';
import type { CompetitiveTeam, TeamMember } from '../domain/models/team';
import type { Tournament } from '../domain/models/tournament';
import {
  nominateTournamentAuctionPokemon,
  resolveTournamentAuctionLot,
  resolveTournamentDraftPick,
  startTournamentPokemonAuction,
  startTournamentSnakeDraft,
  submitTournamentAuctionBid,
  submitTournamentAuctionLineup,
} from '../../server/tournamentModes.js';

function createRegulation(overrides: Partial<Regulation> = {}): Regulation {
  return {
    id: 'reg-vgc',
    name: 'Regulação Competitiva',
    description: 'Teste de modalidades',
    generation: 9,
    versionGroup: 'scarlet-violet',
    battleFormat: 'doubles',
    ruleType: 'allow_all_except_banned',
    allowedPokemonIds: [],
    bannedPokemonIds: [150],
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function createTeamMember(slot: number, pokemonId: number, heldItem: string | null = null): TeamMember {
  return {
    slot,
    pokemonId,
    speciesName: `pokemon-${pokemonId}`,
    level: 50,
    heldItem,
    ability: 'overgrow',
    isHiddenAbility: false,
    nature: 'Adamant',
    evs: { hp: 4, attack: 252, defense: 0, specialAttack: 0, specialDefense: 0, speed: 252 },
    ivs: { hp: 31, attack: 31, defense: 31, specialAttack: 31, specialDefense: 31, speed: 31 },
    moves: ['protect', 'tackle', null, null],
  };
}

function createTeam(
  id: string,
  pokemonIds: number[],
  regulationId = 'reg-vgc'
): CompetitiveTeam {
  const members: (TeamMember | null)[] = Array.from({ length: 6 }, (_, idx) => {
    const pid = pokemonIds[idx];
    return pid ? createTeamMember(idx + 1, pid, `item-${idx + 1}`) : null;
  });
  return {
    id,
    name: `Equipe ${id}`,
    regulationId,
    members,
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function setSession(userId: string, username: string) {
  useAuthStore.setState({
    session: {
      userId,
      username,
      loggedInAt: '2026-01-01T00:00:00.000Z',
    },
  });
}

function createServerMock() {
  const storeRef = () => useTournamentsStore.getState();

  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? 'GET').toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) : {};

    const jsonResponse = (payload: unknown, status = 200) =>
      new Response(JSON.stringify(payload), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });

    if (method === 'PUT' && url.startsWith('/api/tournaments/')) {
      return jsonResponse({ ok: true, tournament: body });
    }
    if (method === 'DELETE' && url.startsWith('/api/tournaments/')) {
      return jsonResponse({ ok: true });
    }

    const match = url.match(/^\/api\/tournaments\/([^/]+)\/(.+)$/);
    if (match && method === 'POST') {
      const [, tournamentId, action] = match;
      const existing = storeRef().tournaments.find((t) => t.id === tournamentId);
      if (!existing) {
        return jsonResponse({ ok: false, error: 'Campeonato não encontrado.' }, 404);
      }
      const cloned = structuredClone(existing) as Tournament;
      let result: { ok: boolean; status?: number; error?: string; tournament?: Tournament };

      switch (action) {
        case 'start-draft':
          result = startTournamentSnakeDraft(
            cloned,
            body.organizerUserId,
            body.eligiblePokemonIds
          );
          break;
        case 'draft-pick':
          result = resolveTournamentDraftPick(cloned, body.userId, body.pokemonId);
          break;
        case 'start-auction':
          result = startTournamentPokemonAuction(
            cloned,
            body.organizerUserId,
            body.eligiblePokemonIds
          );
          break;
        case 'auction-nomination':
          result = nominateTournamentAuctionPokemon(
            cloned,
            body.userId,
            body.pokemonId,
            body.openingBid
          );
          break;
        case 'auction-bid':
          result = submitTournamentAuctionBid(cloned, body.userId, body.amount);
          break;
        case 'resolve-auction':
          result = resolveTournamentAuctionLot(cloned);
          break;
        case 'auction-lineup':
          result = submitTournamentAuctionLineup(
            cloned,
            body.userId,
            body.matchId,
            body.selectedPokemonIds,
            body.activePokemonIds
          );
          break;
        default:
          return jsonResponse({ ok: false, error: `Rota desconhecida: ${action}` }, 404);
      }

      if (!result.ok) {
        return jsonResponse({ ok: false, error: result.error }, result.status ?? 400);
      }
      return jsonResponse({ ok: true, tournament: result.tournament });
    }

    return jsonResponse({ ok: true, tournaments: storeRef().tournaments });
  });
}

beforeEach(() => {
  mockStorage.clear();
  useTournamentsStore.setState({
    tournaments: [],
    pendingTournamentIds: [],
    pendingTournamentDeleteIds: [],
    deletedTournamentIds: [],
  });
  useAuthStore.setState({ session: null });
  vi.stubGlobal('fetch', createServerMock());
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useTournamentsStore — Modalidade Padrão (standard)', () => {
  it('percorre o ciclo completo: inscrição, validação de equipe, Suíço, Top Cut com correção em cascata e reset', () => {
    const regulation = createRegulation();
    setSession('org', 'Organizador');

    const tournament = useTournamentsStore.getState().createTournament({
      name: 'Copa Padrão GLS',
      description: 'Campeonato padrão de 4 jogadores',
      regulation,
      seriesFormat: 'MD3',
      totalSwissRounds: 2,
      topCutSize: 4,
      maxParticipants: 8,
    });

    expect(tournament.format).toBe('standard');
    expect(tournament.status).toBe('inscricoes_abertas');

    // Organizador entra no campeonato sem equipe e depois tenta enviar equipe inválida (#150 banido)
    expect(useTournamentsStore.getState().joinTournament(tournament.inviteCode, null).ok).toBe(
      true
    );

    const bannedTeam = createTeam('banned', [1, 2, 3, 4, 5, 150]);
    expect(
      useTournamentsStore.getState().submitParticipantTeam(tournament.id, bannedTeam).ok
    ).toBe(false);

    // Organizador envia equipe válida
    expect(
      useTournamentsStore
        .getState()
        .submitParticipantTeam(tournament.id, createTeam('t-org', [1, 2, 3, 4, 5, 6])).ok
    ).toBe(true);

    // 3 outros treinadores entram (um pendente inicialmente)
    setSession('p2', 'Treinador 2');
    expect(
      useTournamentsStore
        .getState()
        .joinTournament(tournament.inviteCode, createTeam('t-p2', [11, 12, 13, 14, 15, 16])).ok
    ).toBe(true);

    setSession('p3', 'Treinador 3');
    expect(
      useTournamentsStore
        .getState()
        .joinTournament(tournament.inviteCode, createTeam('t-p3', [21, 22, 23, 24, 25, 26])).ok
    ).toBe(true);

    setSession('p4', 'Treinador 4');
    expect(useTournamentsStore.getState().joinTournament(tournament.inviteCode, null).ok).toBe(
      true
    );

    // Não deixa iniciar Suíço enquanto p4 está pendente (sem dropPendingParticipants)
    setSession('org', 'Organizador');
    const blockedStart = useTournamentsStore.getState().startSwissPhase(tournament.id);
    expect(blockedStart.ok).toBe(false);
    expect(blockedStart.pendingCount).toBe(1);

    // p4 envia equipe e campeonato inicia
    setSession('p4', 'Treinador 4');
    expect(
      useTournamentsStore
        .getState()
        .submitParticipantTeam(tournament.id, createTeam('t-p4', [31, 32, 33, 34, 35, 36])).ok
    ).toBe(true);

    setSession('org', 'Organizador');
    expect(useTournamentsStore.getState().startSwissPhase(tournament.id).ok).toBe(true);

    // Roda 2 rodadas do Suíço
    for (let round = 1; round <= 2; round += 1) {
      const current = useTournamentsStore
        .getState()
        .tournaments.find((t) => t.id === tournament.id)!;
      const roundMatches = current.matches.filter(
        (m) => m.phase === 'swiss' && m.round === round
      );
      expect(roundMatches).toHaveLength(2);
      for (const m of roundMatches) {
        expect(
          useTournamentsStore.getState().submitSwissMatchResult(tournament.id, m.id, 2, 0).ok
        ).toBe(true);
      }
      expect(useTournamentsStore.getState().advanceSwissOrStartTopCut(tournament.id).ok).toBe(
        true
      );
    }

    // Agora está no Top Cut (Top 4: 2 Semifinais + 1 Final)
    let state = useTournamentsStore
      .getState()
      .tournaments.find((t) => t.id === tournament.id)!;
    expect(state.status).toBe('top_cut');
    const semis = state.matches.filter((m) => m.phase === 'top_cut' && m.round === 1);
    const finalMatch = state.matches.find((m) => m.phase === 'top_cut' && m.round === 2)!;
    expect(semis).toHaveLength(2);

    // Finaliza Semis e Final
    expect(
      useTournamentsStore.getState().submitTopCutMatchResult(tournament.id, semis[0].id, 2, 0).ok
    ).toBe(true);
    expect(
      useTournamentsStore.getState().submitTopCutMatchResult(tournament.id, semis[1].id, 2, 1).ok
    ).toBe(true);
    expect(
      useTournamentsStore.getState().submitTopCutMatchResult(tournament.id, finalMatch.id, 2, 0)
        .ok
    ).toBe(true);

    state = useTournamentsStore.getState().tournaments.find((t) => t.id === tournament.id)!;
    expect(state.status).toBe('finalizado');
    expect(state.championUserId).toBe(semis[0].playerAId);

    // Corrige a Semifinal 1: o vencedor anterior é substituído e championUserId deve voltar para null!
    expect(
      useTournamentsStore.getState().submitTopCutMatchResult(tournament.id, semis[0].id, 0, 2).ok
    ).toBe(true);
    state = useTournamentsStore.getState().tournaments.find((t) => t.id === tournament.id)!;
    expect(state.status).toBe('top_cut');
    expect(state.championUserId).toBeNull();

    // Fecha a Final novamente com o novo finalista
    expect(
      useTournamentsStore.getState().submitTopCutMatchResult(tournament.id, finalMatch.id, 2, 1)
        .ok
    ).toBe(true);
    state = useTournamentsStore.getState().tournaments.find((t) => t.id === tournament.id)!;
    expect(state.status).toBe('finalizado');
    expect(state.championUserId).toBe(semis[0].playerBId);

    // Marca um participante como expulso e reinicia o campeonato -> expulso não deve permanecer
    useTournamentsStore.setState((prev) => ({
      tournaments: prev.tournaments.map((t) =>
        t.id === tournament.id
          ? {
              ...t,
              participants: t.participants.map((p) =>
                p.userId === 'p4' ? { ...p, isKicked: true } : p
              ),
            }
          : t
      ),
    }));
    expect(useTournamentsStore.getState().resetTournament(tournament.id).ok).toBe(true);
    state = useTournamentsStore.getState().tournaments.find((t) => t.id === tournament.id)!;
    expect(state.status).toBe('inscricoes_abertas');
    expect(state.matches).toHaveLength(0);
    expect(state.championUserId).toBeNull();
    expect(state.participants.map((p) => p.userId)).not.toContain('p4');
  });
});

describe('useTournamentsStore — Modalidade Draft Snake (snake_draft)', () => {
  it('executa draft completo, bloqueia inscrições/alterações após início, valida 6 Pokémon únicos draftados e conclui torneio', async () => {
    const singlesReg = createRegulation({ battleFormat: 'singles' });
    setSession('org', 'Organizador');

    const tournament = useTournamentsStore.getState().createTournament({
      name: 'Copa Draft Snake',
      description: 'Draft de 6 Pokémon',
      format: 'snake_draft',
      regulation: singlesReg,
      seriesFormat: 'MD1',
      totalSwissRounds: 1,
      topCutSize: 2,
      maxParticipants: 8,
    });

    // Organizador entra no campeonato Draft
    expect(useTournamentsStore.getState().joinTournament(tournament.inviteCode).ok).toBe(true);

    // Não permite entrar já com equipe pronta no modo Draft Snake
    setSession('p2', 'Treinador 2');
    expect(
      useTournamentsStore
        .getState()
        .joinTournament(tournament.inviteCode, createTeam('t-premature', [1, 2, 3, 4, 5, 6])).ok
    ).toBe(false);
    expect(useTournamentsStore.getState().joinTournament(tournament.inviteCode).ok).toBe(true);

    // Inicia o draft
    setSession('org', 'Organizador');
    const eligible = Array.from({ length: 20 }, (_, i) => i + 1);
    const startDraftRes = await useTournamentsStore
      .getState()
      .startSnakeDraft(tournament.id, eligible);
    expect(startDraftRes.ok).toBe(true);

    // Após início do draft, novos jogadores não podem entrar e config não pode ser alterada
    setSession('p3', 'Treinador 3');
    expect(useTournamentsStore.getState().joinTournament(tournament.inviteCode).ok).toBe(false);

    setSession('org', 'Organizador');
    useTournamentsStore.getState().updateTournamentConfig(tournament.id, { seriesFormat: 'MD3' });
    expect(
      useTournamentsStore.getState().tournaments.find((t) => t.id === tournament.id)?.seriesFormat
    ).toBe('MD1');

    // Executa as 6 rodadas do draft
    let nextPokemon = 1;
    for (let round = 1; round <= 6; round += 1) {
      setSession('org', 'Organizador');
      expect(
        (await useTournamentsStore.getState().submitSnakeDraftPick(tournament.id, nextPokemon++))
          .ok
      ).toBe(true);

      setSession('p2', 'Treinador 2');
      expect(
        (await useTournamentsStore.getState().submitSnakeDraftPick(tournament.id, nextPokemon++))
          .ok
      ).toBe(true);
    }

    const afterDraft = useTournamentsStore
      .getState()
      .tournaments.find((t) => t.id === tournament.id)!;
    expect(afterDraft.draft?.status).toBe('completed');
    const orgPicks = afterDraft.draft!.picksByParticipant.org;
    const p2Picks = afterDraft.draft!.picksByParticipant.p2;
    expect(orgPicks).toHaveLength(6);
    expect(p2Picks).toHaveLength(6);

    // Rejeita equipe com Pokémon não draftado ou com repetições de um único Pokémon draftado (mesmo em Singles)
    setSession('org', 'Organizador');
    expect(
      useTournamentsStore
        .getState()
        .submitParticipantTeam(tournament.id, createTeam('wrong', [99, ...orgPicks.slice(1)])).ok
    ).toBe(false);
    expect(
      useTournamentsStore
        .getState()
        .submitParticipantTeam(
          tournament.id,
          createTeam('dup', [orgPicks[0], orgPicks[0], orgPicks[0], orgPicks[0], orgPicks[0], orgPicks[0]])
        ).ok
    ).toBe(false);

    // Envia equipes válidas com os 6 Pokémon únicos draftados
    expect(
      useTournamentsStore
        .getState()
        .submitParticipantTeam(tournament.id, createTeam('org-draft', orgPicks)).ok
    ).toBe(true);

    setSession('p2', 'Treinador 2');
    expect(
      useTournamentsStore
        .getState()
        .submitParticipantTeam(tournament.id, createTeam('p2-draft', p2Picks)).ok
    ).toBe(true);

    // Inicia Suíço -> Top 2 -> Finaliza
    setSession('org', 'Organizador');
    expect(useTournamentsStore.getState().startSwissPhase(tournament.id).ok).toBe(true);

    const swissMatch = useTournamentsStore
      .getState()
      .tournaments.find((t) => t.id === tournament.id)!
      .matches.find((m) => m.phase === 'swiss')!;
    expect(
      useTournamentsStore.getState().submitSwissMatchResult(tournament.id, swissMatch.id, 1, 0).ok
    ).toBe(true);
    expect(useTournamentsStore.getState().advanceSwissOrStartTopCut(tournament.id).ok).toBe(true);

    const topCutFinal = useTournamentsStore
      .getState()
      .tournaments.find((t) => t.id === tournament.id)!
      .matches.find((m) => m.phase === 'top_cut')!;
    expect(
      useTournamentsStore.getState().submitTopCutMatchResult(tournament.id, topCutFinal.id, 1, 0)
        .ok
    ).toBe(true);

    const finished = useTournamentsStore
      .getState()
      .tournaments.find((t) => t.id === tournament.id)!;
    expect(finished.status).toBe('finalizado');
    expect(finished.championUserId).toBe(topCutFinal.playerAId);
  });
});

describe('useTournamentsStore — Modalidade Leilão de Pokémon (pokemon_auction)', () => {
  it('bloqueia entrada/edição após início do leilão, conclui todos os lotes, salva seleção 6/4 da partida e finaliza torneio', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-01T10:00:00.000Z'));

    const regulation = createRegulation();
    setSession('org', 'Organizador');

    const tournament = useTournamentsStore.getState().createTournament({
      name: 'Copa Leilão GLS',
      description: 'Leilão de elenco de 10 Pokémon',
      format: 'pokemon_auction',
      regulation,
      seriesFormat: 'MD1',
      totalSwissRounds: 1,
      topCutSize: 2,
      maxParticipants: 8,
      pokemonAuctionSettings: {
        initialBudget: 100,
        minBidIncrement: 1,
        durationSeconds: 30,
      },
    });

    // Organizador entra no campeonato Leilão
    expect(useTournamentsStore.getState().joinTournament(tournament.inviteCode).ok).toBe(true);

    // Não permite entrar com equipe pronta no modo Leilão
    setSession('p2', 'Treinador 2');
    expect(
      useTournamentsStore
        .getState()
        .joinTournament(tournament.inviteCode, createTeam('t-premature', [1, 2, 3, 4, 5, 6])).ok
    ).toBe(false);
    expect(useTournamentsStore.getState().joinTournament(tournament.inviteCode).ok).toBe(true);

    // Inicia o leilão com 25 Pokémon elegíveis (>= 2 * 10)
    setSession('org', 'Organizador');
    const eligible = Array.from({ length: 25 }, (_, i) => i + 1);
    const startRes = await useTournamentsStore
      .getState()
      .startPokemonAuction(tournament.id, eligible);
    expect(startRes.ok).toBe(true);

    // Após início do leilão, ninguém mais pode entrar e a configuração fica bloqueada
    setSession('p3', 'Treinador 3');
    expect(useTournamentsStore.getState().joinTournament(tournament.inviteCode).ok).toBe(false);

    setSession('org', 'Organizador');
    useTournamentsStore.getState().updateTournamentConfig(tournament.id, { seriesFormat: 'MD3' });
    expect(
      useTournamentsStore.getState().tournaments.find((t) => t.id === tournament.id)?.seriesFormat
    ).toBe('MD1');

    // Executa 20 lotes (10 Pokémon para cada jogador) com disputa de lances no 1º lote
    let nextPokemon = 1;
    for (let lotIndex = 0; lotIndex < 20; lotIndex += 1) {
      const current = useTournamentsStore
        .getState()
        .tournaments.find((t) => t.id === tournament.id)!;
      const nominatorId = current.pokemonAuction!.currentNominatorUserId!;
      const otherId = nominatorId === 'org' ? 'p2' : 'org';

      setSession(nominatorId, nominatorId);
      const nomRes = await useTournamentsStore
        .getState()
        .nominateAuctionPokemon(tournament.id, nextPokemon++, 5);
      expect(nomRes.ok).toBe(true);

      if (lotIndex === 0) {
        setSession(otherId, otherId);
        const bidRes = await useTournamentsStore
          .getState()
          .submitAuctionBid(tournament.id, 7);
        expect(bidRes.ok).toBe(true);
      }

      vi.advanceTimersByTime(30_000);
      const resolveRes = await useTournamentsStore.getState().resolveAuctionLot(tournament.id);
      expect(resolveRes.ok).toBe(true);
    }

    const completedAuction = useTournamentsStore
      .getState()
      .tournaments.find((t) => t.id === tournament.id)!;
    expect(completedAuction.pokemonAuction?.status).toBe('completed');
    expect(completedAuction.pokemonAuction?.rosters.org).toHaveLength(10);
    expect(completedAuction.pokemonAuction?.rosters.p2).toHaveLength(10);

    // Inicia Fase Suíça (não precisa de submitParticipantTeam no modo Leilão)
    setSession('org', 'Organizador');
    expect(useTournamentsStore.getState().startSwissPhase(tournament.id).ok).toBe(true);

    const swissMatch = useTournamentsStore
      .getState()
      .tournaments.find((t) => t.id === tournament.id)!
      .matches.find((m) => m.phase === 'swiss')!;

    // Salva seleção 6 de 10 e 4 ativos para ambos os jogadores
    const orgRoster = completedAuction.pokemonAuction!.rosters.org;
    const p2Roster = completedAuction.pokemonAuction!.rosters.p2;

    setSession('org', 'Organizador');
    const orgLineupRes = await useTournamentsStore
      .getState()
      .submitMatchPokemonLineup(
        tournament.id,
        swissMatch.id,
        orgRoster.slice(0, 6),
        orgRoster.slice(0, 4)
      );
    expect(orgLineupRes.ok).toBe(true);

    setSession('p2', 'Treinador 2');
    const p2LineupRes = await useTournamentsStore
      .getState()
      .submitMatchPokemonLineup(
        tournament.id,
        swissMatch.id,
        p2Roster.slice(0, 6),
        p2Roster.slice(0, 4)
      );
    expect(p2LineupRes.ok).toBe(true);

    // Registra resultado do Suíço -> Top Cut -> Finaliza -> Reinicia
    setSession('org', 'Organizador');
    expect(
      useTournamentsStore.getState().submitSwissMatchResult(tournament.id, swissMatch.id, 1, 0).ok
    ).toBe(true);
    expect(useTournamentsStore.getState().advanceSwissOrStartTopCut(tournament.id).ok).toBe(true);

    const finalMatch = useTournamentsStore
      .getState()
      .tournaments.find((t) => t.id === tournament.id)!
      .matches.find((m) => m.phase === 'top_cut')!;
    expect(
      useTournamentsStore.getState().submitTopCutMatchResult(tournament.id, finalMatch.id, 0, 1)
        .ok
    ).toBe(true);

    const finished = useTournamentsStore
      .getState()
      .tournaments.find((t) => t.id === tournament.id)!;
    expect(finished.status).toBe('finalizado');
    expect(finished.championUserId).toBe(finalMatch.playerBId);

    // Reinicia o campeonato de Leilão e confirma restauração do estado inicial
    expect(useTournamentsStore.getState().resetTournament(tournament.id).ok).toBe(true);
    const resetState = useTournamentsStore
      .getState()
      .tournaments.find((t) => t.id === tournament.id)!;
    expect(resetState.status).toBe('inscricoes_abertas');
    expect(resetState.pokemonAuction?.status).toBe('not_started');
    expect(resetState.pokemonAuction?.lots).toHaveLength(0);
    expect(resetState.pokemonAuction?.rosters).toEqual({});
  });
});
