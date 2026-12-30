import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  advanceAuctionNominator,
  mergePreservedAuctionLineups,
  nominateTournamentAuctionPokemon,
  resolveTournamentAuctionLot,
  resolveTournamentDraftPick,
  startTournamentPokemonAuction,
  startTournamentSnakeDraft,
  submitTournamentAuctionBid,
  submitTournamentAuctionLineup,
  toPublicTournament,
} from './tournamentModes.js';

function createBaseRegulation(overrides = {}) {
  return {
    id: 'reg-1',
    name: 'Regulação Teste',
    description: '',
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

function createDraftTournament(participantIds = ['u1', 'u2']) {
  return {
    id: 't-draft',
    name: 'Copa Draft',
    organizerUserId: participantIds[0],
    format: 'snake_draft',
    status: 'inscricoes_abertas',
    regulationSnapshot: createBaseRegulation(),
    participants: participantIds.map((userId) => ({ userId, username: userId })),
    draft: {
      status: 'not_started',
      pickCount: 6,
      currentRound: 1,
      participantOrder: [],
      eligiblePokemonIds: [],
      picksByParticipant: {},
      currentRoundAcceptedUserIds: [],
      currentRoundSubmittedUserIds: [],
      currentRoundSubmissions: {},
    },
    matches: [],
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function createAuctionTournament(participantIds = ['u1', 'u2'], auctionOverrides = {}) {
  return {
    id: 't-auction',
    name: 'Copa Leilão',
    organizerUserId: participantIds[0],
    format: 'pokemon_auction',
    status: 'inscricoes_abertas',
    regulationSnapshot: createBaseRegulation(),
    participants: participantIds.map((userId) => ({ userId, username: userId })),
    pokemonAuction: {
      status: 'not_started',
      rosterSize: 10,
      selectionCount: 6,
      fieldCount: 4,
      initialBudget: 100,
      minBidIncrement: 1,
      durationSeconds: 30,
      currentRound: 1,
      participantOrder: [],
      nominatedUserIds: [],
      currentNominatorUserId: null,
      eligiblePokemonIds: [],
      rosters: {},
      balances: {},
      lots: [],
      activeLotId: null,
      ...auctionOverrides,
    },
    matches: [],
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('server/tournamentModes — Draft Snake', () => {
  it('inicia draft, oculta escolhas simultâneas em toPublicTournament e resolve colisões pela ordem ida/volta até concluir', () => {
    const tournament = createDraftTournament(['u1', 'u2']);
    const eligible = Array.from({ length: 20 }, (_, i) => i + 1);

    // Só organizador pode iniciar e Pokémon banido (#150) é bloqueado
    expect(startTournamentSnakeDraft(tournament, 'u2', eligible).status).toBe(403);
    expect(startTournamentSnakeDraft(tournament, 'u1', [...eligible, 150]).status).toBe(400);

    const started = startTournamentSnakeDraft(tournament, 'u1', eligible);
    expect(started.ok).toBe(true);
    expect(tournament.draft.status).toBe('in_progress');
    expect(tournament.draft.participantOrder).toHaveLength(2);

    const [first, second] = tournament.draft.participantOrder;

    // Rodada 1 (ímpar): prioridade é `first`. Ambos enviam #1 -> `first` leva #1, `second` reescolhe.
    expect(resolveTournamentDraftPick(tournament, first, 1).ok).toBe(true);

    // Enquanto second não enviou, toPublicTournament mascara currentRoundSubmissions
    const publicMidRound = toPublicTournament(tournament, second);
    expect(publicMidRound.draft.currentRoundSubmissions).toEqual({});
    expect(publicMidRound.draft.currentRoundSubmittedUserIds).toEqual([first]);

    expect(resolveTournamentDraftPick(tournament, second, 1).ok).toBe(true);
    expect(tournament.draft.picksByParticipant[first]).toEqual([1]);
    expect(tournament.draft.picksByParticipant[second]).toEqual([]);
    expect(tournament.draft.currentRound).toBe(1);
    expect(tournament.draft.currentRoundAcceptedUserIds).toEqual([first]);

    // `second` escolhe #2 -> conclui Rodada 1 e avança para Rodada 2
    expect(resolveTournamentDraftPick(tournament, second, 2).ok).toBe(true);
    expect(tournament.draft.picksByParticipant[second]).toEqual([2]);
    expect(tournament.draft.currentRound).toBe(2);

    // Rodada 2 (par): prioridade inverte -> `second` tem preferência na colisão por #3
    expect(resolveTournamentDraftPick(tournament, first, 3).ok).toBe(true);
    expect(resolveTournamentDraftPick(tournament, second, 3).ok).toBe(true);
    expect(tournament.draft.picksByParticipant[second]).toEqual([2, 3]);
    expect(tournament.draft.picksByParticipant[first]).toEqual([1]);

    // `first` completa Rodada 2 com #4
    expect(resolveTournamentDraftPick(tournament, first, 4).ok).toBe(true);
    expect(tournament.draft.currentRound).toBe(3);

    // Conclui Rodadas 3 a 6 sem colisões
    let nextPokemon = 5;
    for (let round = 3; round <= 6; round += 1) {
      expect(resolveTournamentDraftPick(tournament, first, nextPokemon++).ok).toBe(true);
      expect(resolveTournamentDraftPick(tournament, second, nextPokemon++).ok).toBe(true);
    }

    expect(tournament.draft.status).toBe('completed');
    expect(tournament.draft.picksByParticipant[first]).toHaveLength(6);
    expect(tournament.draft.picksByParticipant[second]).toHaveLength(6);

    // Não aceita novos picks após concluído
    expect(resolveTournamentDraftPick(tournament, first, 19).status).toBe(409);
  });
});

describe('server/tournamentModes — Leilão de Pokémon', () => {
  it('rotaciona o indicador sem repetir o último jogador na virada de rodada e pula elencos cheios', () => {
    const auction = {
      status: 'in_progress',
      rosterSize: 2,
      currentRound: 1,
      participantOrder: ['u1', 'u2', 'u3'],
      nominatedUserIds: ['u1', 'u2', 'u3'],
      currentNominatorUserId: 'u3',
      rosters: { u1: [1], u2: [2], u3: [3] },
    };

    // Virada da Rodada 1 -> 2 após u3 indicar: próximo deve ser u1, NÃO u3 novamente!
    advanceAuctionNominator(auction, 'u3');
    expect(auction.currentRound).toBe(2);
    expect(auction.currentNominatorUserId).toBe('u1');

    // Se u2 já tiver elenco completo, depois de u1 o turno deve pular u2 e ir para u3
    auction.nominatedUserIds = ['u1'];
    auction.rosters.u2 = [2, 4];
    advanceAuctionNominator(auction, 'u1');
    expect(auction.currentNominatorUserId).toBe('u3');

    // Quando todos completam, encerra o leilão
    auction.rosters.u1 = [1, 5];
    auction.rosters.u3 = [3, 6];
    advanceAuctionNominator(auction, 'u3');
    expect(auction.status).toBe('completed');
    expect(auction.currentNominatorUserId).toBeNull();
  });

  it('executa ciclo completo do leilão (indicação, lances, reserva mínima, timer e conclusão) e protege lineups', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-01T12:00:00.000Z'));

    const tournament = createAuctionTournament(['u1', 'u2'], {
      rosterSize: 2,
      selectionCount: 2,
      fieldCount: 1,
      initialBudget: 20,
      minBidIncrement: 2,
      durationSeconds: 30,
    });
    const eligible = [1, 2, 3, 4, 5, 6];

    expect(startTournamentPokemonAuction(tournament, 'u2', eligible).status).toBe(403);
    expect(startTournamentPokemonAuction(tournament, 'u1', eligible).ok).toBe(true);

    const [p1, p2] = tournament.pokemonAuction.participantOrder;
    expect(tournament.pokemonAuction.currentNominatorUserId).toBe(p1);

    // Reserva mínima: com 20 créditos e 2 vagas, lance máximo é 19 (reserva 1 crédito para a 2ª vaga)
    expect(nominateTournamentAuctionPokemon(tournament, p1, 1, 20).status).toBe(400);
    expect(nominateTournamentAuctionPokemon(tournament, p2, 1, 5).status).toBe(403);

    // p1 indica #1 por 5
    expect(nominateTournamentAuctionPokemon(tournament, p1, 1, 5).ok).toBe(true);
    const firstCloseAt = Date.parse(tournament.pokemonAuction.lots[0].closesAt);

    // Incremento mínimo de 2 exige >= 7; p1 já lidera e não pode dar lance em si mesmo
    expect(submitTournamentAuctionBid(tournament, p1, 7).status).toBe(409);
    expect(submitTournamentAuctionBid(tournament, p2, 6).status).toBe(400);

    // Avança 10s e p2 cobre com 8 -> timer reinicia +30s
    vi.advanceTimersByTime(10_000);
    expect(submitTournamentAuctionBid(tournament, p2, 8).ok).toBe(true);
    expect(Date.parse(tournament.pokemonAuction.lots[0].closesAt)).toBeGreaterThan(firstCloseAt);

    // Não resolve antes do fim do prazo
    expect(resolveTournamentAuctionLot(tournament).status).toBe(409);

    // Expira e resolve lote 1 -> p2 arremata #1 por 8; vez de indicar passa para p2
    vi.advanceTimersByTime(30_000);
    expect(resolveTournamentAuctionLot(tournament).ok).toBe(true);
    expect(tournament.pokemonAuction.rosters[p2]).toEqual([1]);
    expect(tournament.pokemonAuction.balances[p2]).toBe(12);
    expect(tournament.pokemonAuction.currentNominatorUserId).toBe(p2);

    // Lote 2: p2 indica #2 por 5 e vence -> p2 completa elenco (2/2)!
    expect(nominateTournamentAuctionPokemon(tournament, p2, 2, 5).ok).toBe(true);
    vi.advanceTimersByTime(30_000);
    expect(resolveTournamentAuctionLot(tournament).ok).toBe(true);
    expect(tournament.pokemonAuction.rosters[p2]).toEqual([1, 2]);
    // Na virada de rodada, vez vai para p1 (p2 já completou)
    expect(tournament.pokemonAuction.currentNominatorUserId).toBe(p1);

    // Lotes 3 e 4: p1 completa seu elenco de 2 Pokémon (p2 não pode mais dar lance)
    expect(nominateTournamentAuctionPokemon(tournament, p1, 3, 5).ok).toBe(true);
    expect(submitTournamentAuctionBid(tournament, p2, 7).status).toBe(409);
    vi.advanceTimersByTime(30_000);
    expect(resolveTournamentAuctionLot(tournament).ok).toBe(true);

    expect(nominateTournamentAuctionPokemon(tournament, p1, 4, 5).ok).toBe(true);
    vi.advanceTimersByTime(30_000);
    expect(resolveTournamentAuctionLot(tournament).ok).toBe(true);

    expect(tournament.pokemonAuction.status).toBe('completed');
    expect(tournament.pokemonAuction.rosters[p1]).toEqual([3, 4]);
    expect(tournament.pokemonAuction.rosters[p2]).toEqual([1, 2]);

    // Seleção secreta por partida + mascaramento + preservação no merge
    tournament.matches = [
      {
        id: 'match-1',
        phase: 'swiss',
        round: 1,
        playerAId: p1,
        playerBId: p2,
        isBye: false,
        isCompleted: false,
      },
    ];

    // Rejeita Pokémon que não pertence ao elenco
    expect(submitTournamentAuctionLineup(tournament, p1, 'match-1', [1, 3], [3]).status).toBe(400);
    expect(submitTournamentAuctionLineup(tournament, p1, 'match-1', [3, 4], [3]).ok).toBe(true);
    expect(submitTournamentAuctionLineup(tournament, p2, 'match-1', [1, 2], [2]).ok).toBe(true);

    // Visão pública de p1 vê o próprio lineup, mas o de p2 vem mascarado
    const viewForP1 = toPublicTournament(tournament, p1);
    expect(viewForP1.matches[0].pokemonAuctionLineups[p1]).toEqual({
      selectedPokemonIds: [3, 4],
      activePokemonIds: [3],
    });
    expect(viewForP1.matches[0].pokemonAuctionLineups[p2]).toEqual({
      selectedPokemonIds: [],
      activePokemonIds: [],
      submitted: true,
    });

    // mergePreservedAuctionLineups evita que um PUT vindo do cliente de p1 apague o lineup secreto de p2
    const merged = mergePreservedAuctionLineups(viewForP1, tournament);
    expect(merged.matches[0].pokemonAuctionLineups[p2]).toEqual({
      selectedPokemonIds: [1, 2],
      activePokemonIds: [2],
    });

    // Quando a partida termina, ambos os lineups são revelados
    tournament.matches[0].isCompleted = true;
    const revealed = toPublicTournament(tournament, p1);
    expect(revealed.matches[0].pokemonAuctionLineups[p2]).toEqual({
      selectedPokemonIds: [1, 2],
      activePokemonIds: [2],
    });
  });
});
