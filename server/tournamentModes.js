import crypto from 'node:crypto';
import { isPokemonExcludedByRegulationTags } from './regulationExclusionTags.js';

export function isPokemonAllowedInTournamentRegulation(pokemonId, regulation) {
  if (isPokemonExcludedByRegulationTags(pokemonId, null, regulation)) {
    return false;
  }
  if (regulation?.ruleType === 'only_selected') {
    return (
      Array.isArray(regulation.allowedPokemonIds) &&
      regulation.allowedPokemonIds.includes(pokemonId)
    );
  }
  return (
    !Array.isArray(regulation?.bannedPokemonIds) ||
    !regulation.bannedPokemonIds.includes(pokemonId)
  );
}

export function toPublicTournament(tournament, viewerUserId = null, liveMatchRoomMap = null) {
  let publicTournament = tournament;

  if (publicTournament.format === 'snake_draft' && publicTournament.draft) {
    publicTournament = {
      ...publicTournament,
      draft: {
        ...publicTournament.draft,
        currentRoundSubmissions: {},
      },
    };
  }

  if (
    publicTournament.format === 'random_doubles' &&
    Array.isArray(publicTournament.participants)
  ) {
    publicTournament = {
      ...publicTournament,
      participants: publicTournament.participants.map((participant) => {
        if (!participant?.teamSnapshot) return participant;
        if (viewerUserId && participant.userId === viewerUserId) {
          return participant;
        }
        return {
          ...participant,
          teamSnapshot: null,
        };
      }),
    };
  }

  if (
    publicTournament.format === 'pokemon_auction' &&
    Array.isArray(publicTournament.matches)
  ) {
    publicTournament = {
      ...publicTournament,
      matches: publicTournament.matches.map((match) => {
        if (match.isCompleted || !match.pokemonAuctionLineups) {
          return match;
        }
        const redactedLineups = {};
        for (const [uid, lineup] of Object.entries(match.pokemonAuctionLineups)) {
          if (viewerUserId && uid === viewerUserId) {
            redactedLineups[uid] = lineup;
          } else {
            redactedLineups[uid] = {
              selectedPokemonIds: [],
              activePokemonIds: [],
              submitted: true,
            };
          }
        }
        return {
          ...match,
          pokemonAuctionLineups: redactedLineups,
        };
      }),
    };
  }

  if (liveMatchRoomMap && Array.isArray(publicTournament.matches)) {
    const resolveLiveRoomId = (matchId) =>
      liveMatchRoomMap instanceof Map
        ? liveMatchRoomMap.get(matchId)
        : liveMatchRoomMap[matchId];
    let hasMatchPatch = false;
    const patchedMatches = publicTournament.matches.map((match) => {
      if (!match || match.isCompleted || match.isBye) return match;
      const liveRoomId = resolveLiveRoomId(match.id);
      if (!liveRoomId || match.showdownBattleRoomId === liveRoomId) return match;
      hasMatchPatch = true;
      return {
        ...match,
        showdownBattleRoomId: liveRoomId,
      };
    });
    if (hasMatchPatch) {
      publicTournament = {
        ...publicTournament,
        matches: patchedMatches,
      };
    }
  }

  return publicTournament;
}

export function mergePreservedAuctionLineups(incomingTournament, existingTournament) {
  if (
    !existingTournament ||
    existingTournament.format !== 'pokemon_auction' ||
    !Array.isArray(existingTournament.matches) ||
    !Array.isArray(incomingTournament.matches)
  ) {
    return incomingTournament;
  }

  const existingMatchesById = new Map(
    existingTournament.matches.map((match) => [match.id, match])
  );

  return {
    ...incomingTournament,
    matches: incomingTournament.matches.map((match) => {
      const existingMatch = existingMatchesById.get(match.id);
      if (!existingMatch?.pokemonAuctionLineups) {
        return match;
      }
      const mergedLineups = { ...(match.pokemonAuctionLineups ?? {}) };
      for (const [uid, existingLineup] of Object.entries(existingMatch.pokemonAuctionLineups)) {
        const incomingLineup = mergedLineups[uid];
        if (
          !incomingLineup ||
          !Array.isArray(incomingLineup.selectedPokemonIds) ||
          incomingLineup.selectedPokemonIds.length === 0
        ) {
          mergedLineups[uid] = existingLineup;
        }
      }
      return {
        ...match,
        pokemonAuctionLineups: mergedLineups,
      };
    }),
  };
}

export function startTournamentSnakeDraft(tournament, organizerUserId, eligiblePokemonIds) {
  if (tournament.format !== 'snake_draft' || !tournament.draft) {
    return { ok: false, status: 400, error: 'Este campeonato não usa Draft Snake.' };
  }
  if (tournament.organizerUserId !== organizerUserId) {
    return { ok: false, status: 403, error: 'Somente o organizador pode iniciar o draft.' };
  }
  if (
    tournament.status !== 'inscricoes_abertas' ||
    tournament.draft.status !== 'not_started'
  ) {
    return { ok: false, status: 409, error: 'O draft já foi iniciado ou não pode ser iniciado.' };
  }
  if (!Array.isArray(tournament.participants) || tournament.participants.length < 2) {
    return {
      ok: false,
      status: 400,
      error: 'São necessários pelo menos 2 participantes para iniciar o draft.',
    };
  }
  if (
    !Array.isArray(eligiblePokemonIds) ||
    eligiblePokemonIds.some(
      (pokemonId) =>
        !Number.isInteger(pokemonId) ||
        pokemonId < 1 ||
        !isPokemonAllowedInTournamentRegulation(pokemonId, tournament.regulationSnapshot)
    )
  ) {
    return {
      ok: false,
      status: 400,
      error: 'A lista de Pokémon contém escolhas inválidas para a regulação.',
    };
  }

  const eligibleIds = [...new Set(eligiblePokemonIds)];
  const pickCount = 6;
  if (eligibleIds.length < tournament.participants.length * pickCount) {
    return {
      ok: false,
      status: 400,
      error: 'A regulação não possui Pokémon suficientes para todos os picks.',
    };
  }

  const participantOrder = tournament.participants.map((participant) => participant.userId);
  for (let index = participantOrder.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [participantOrder[index], participantOrder[randomIndex]] = [
      participantOrder[randomIndex],
      participantOrder[index],
    ];
  }

  tournament.draft = {
    status: 'in_progress',
    pickCount,
    currentRound: 1,
    participantOrder,
    eligiblePokemonIds: eligibleIds,
    picksByParticipant: Object.fromEntries(
      participantOrder.map((userId) => [userId, []])
    ),
    currentRoundAcceptedUserIds: [],
    currentRoundSubmittedUserIds: [],
    currentRoundSubmissions: {},
  };
  tournament.updatedAt = new Date().toISOString();
  return { ok: true, tournament };
}

export function resolveTournamentDraftPick(tournament, userId, pokemonId) {
  const draft = tournament.draft;
  if (tournament.format !== 'snake_draft' || !draft) {
    return { ok: false, status: 400, error: 'Este campeonato não usa Draft Snake.' };
  }
  if (draft.status !== 'in_progress') {
    return { ok: false, status: 409, error: 'O draft não está em andamento.' };
  }
  if (!tournament.participants.some((participant) => participant.userId === userId)) {
    return { ok: false, status: 403, error: 'Você não está inscrito neste draft.' };
  }
  if (!Number.isInteger(pokemonId) || pokemonId < 1) {
    return { ok: false, status: 400, error: 'ID de Pokémon inválido.' };
  }

  const submissions = draft.currentRoundSubmissions ?? {};
  const existingSubmission = submissions[userId];
  if (existingSubmission !== undefined) {
    return existingSubmission === pokemonId
      ? { ok: true, tournament }
      : { ok: false, status: 409, error: 'Você já enviou sua escolha desta rodada.' };
  }

  const picksByParticipant = draft.picksByParticipant ?? {};
  const userPicks = picksByParticipant[userId] ?? [];
  if (
    (draft.currentRoundAcceptedUserIds ?? []).includes(userId) &&
    userPicks[userPicks.length - 1] === pokemonId
  ) {
    return { ok: true, tournament };
  }
  if (userPicks.length >= draft.pickCount) {
    return { ok: false, status: 409, error: 'Você já completou seus picks do draft.' };
  }
  if (
    (draft.currentRoundAcceptedUserIds ?? []).includes(userId) ||
    !draft.participantOrder.includes(userId)
  ) {
    return { ok: false, status: 409, error: 'Seu pick desta rodada já foi confirmado.' };
  }
  if (
    !Array.isArray(draft.eligiblePokemonIds) ||
    !draft.eligiblePokemonIds.includes(pokemonId) ||
    !isPokemonAllowedInTournamentRegulation(pokemonId, tournament.regulationSnapshot)
  ) {
    return { ok: false, status: 400, error: 'Este Pokémon não está disponível na regulação.' };
  }

  const takenPokemonIds = new Set(Object.values(picksByParticipant).flat());
  if (takenPokemonIds.has(pokemonId)) {
    return {
      ok: false,
      status: 409,
      error: 'Este Pokémon já foi escolhido em uma rodada anterior.',
    };
  }

  const nextSubmissions = { ...submissions, [userId]: pokemonId };
  const acceptedUserIds = draft.currentRoundAcceptedUserIds ?? [];
  const activeUserIds = draft.participantOrder.filter(
    (participantId) =>
      (picksByParticipant[participantId]?.length ?? 0) < draft.pickCount &&
      !acceptedUserIds.includes(participantId)
  );
  draft.currentRoundSubmissions = nextSubmissions;
  draft.currentRoundSubmittedUserIds = Object.keys(nextSubmissions);

  if (activeUserIds.every((participantId) => nextSubmissions[participantId] !== undefined)) {
    const nextPicks = Object.fromEntries(
      Object.entries(picksByParticipant).map(([participantId, picks]) => [
        participantId,
        [...picks],
      ])
    );
    const claimedPokemonIds = new Set(takenPokemonIds);
    const priorityOrder =
      draft.currentRound % 2 === 0
        ? [...draft.participantOrder].reverse()
        : draft.participantOrder;

    for (const participantId of priorityOrder) {
      if (!activeUserIds.includes(participantId)) continue;
      const proposedPokemonId = nextSubmissions[participantId];
      if (proposedPokemonId === undefined || claimedPokemonIds.has(proposedPokemonId)) {
        continue;
      }
      nextPicks[participantId].push(proposedPokemonId);
      claimedPokemonIds.add(proposedPokemonId);
    }

    tournament.draft.picksByParticipant = nextPicks;
    const isDraftComplete = draft.participantOrder.every(
      (participantId) => (nextPicks[participantId]?.length ?? 0) >= draft.pickCount
    );
    const isRoundComplete = draft.participantOrder.every(
      (participantId) => (nextPicks[participantId]?.length ?? 0) >= draft.currentRound
    );

    if (isDraftComplete) {
      draft.status = 'completed';
      draft.currentRound = draft.pickCount;
      draft.currentRoundAcceptedUserIds = [...draft.participantOrder];
      draft.currentRoundSubmittedUserIds = [];
      draft.currentRoundSubmissions = {};
    } else if (isRoundComplete) {
      draft.currentRound += 1;
      draft.currentRoundAcceptedUserIds = [];
      draft.currentRoundSubmittedUserIds = [];
      draft.currentRoundSubmissions = {};
    } else {
      draft.currentRoundAcceptedUserIds = draft.participantOrder.filter(
        (participantId) =>
          (nextPicks[participantId]?.length ?? 0) >= draft.currentRound
      );
      draft.currentRoundSubmittedUserIds = [];
      draft.currentRoundSubmissions = {};
    }
  }

  tournament.updatedAt = new Date().toISOString();
  return { ok: true, tournament };
}

export function startTournamentPokemonAuction(tournament, organizerUserId, eligiblePokemonIds) {
  const auction = tournament.pokemonAuction;
  if (tournament.format !== 'pokemon_auction' || !auction) {
    return { ok: false, status: 400, error: 'Este campeonato não usa a modalidade Leilão.' };
  }
  if (tournament.organizerUserId !== organizerUserId) {
    return { ok: false, status: 403, error: 'Somente o organizador pode iniciar o leilão.' };
  }
  if (tournament.status !== 'inscricoes_abertas' || auction.status !== 'not_started') {
    return {
      ok: false,
      status: 409,
      error: 'O leilão já foi iniciado ou as inscrições foram encerradas.',
    };
  }
  if (!Array.isArray(tournament.participants) || tournament.participants.length < 2) {
    return {
      ok: false,
      status: 400,
      error: 'São necessários pelo menos 2 participantes para iniciar o leilão.',
    };
  }
  if (
    !Number.isInteger(auction.initialBudget) ||
    auction.initialBudget < auction.rosterSize ||
    !Number.isInteger(auction.minBidIncrement) ||
    auction.minBidIncrement < 1 ||
    !Number.isInteger(auction.durationSeconds) ||
    auction.durationSeconds < 10 ||
    auction.durationSeconds > 3600
  ) {
    return {
      ok: false,
      status: 400,
      error: 'As configurações de saldo, incremento ou duração são inválidas.',
    };
  }
  if (
    !Array.isArray(eligiblePokemonIds) ||
    eligiblePokemonIds.some(
      (pokemonId) =>
        !Number.isInteger(pokemonId) ||
        pokemonId < 1 ||
        !isPokemonAllowedInTournamentRegulation(pokemonId, tournament.regulationSnapshot)
    )
  ) {
    return {
      ok: false,
      status: 400,
      error: 'A lista de Pokémon contém escolhas inválidas para a regulação.',
    };
  }

  const eligibleIds = [...new Set(eligiblePokemonIds)];
  if (eligibleIds.length < tournament.participants.length * auction.rosterSize) {
    return {
      ok: false,
      status: 400,
      error: 'A regulação não possui Pokémon suficientes para todos os elencos.',
    };
  }

  const participantOrder = tournament.participants.map((participant) => participant.userId);
  for (let index = participantOrder.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [participantOrder[index], participantOrder[randomIndex]] = [
      participantOrder[randomIndex],
      participantOrder[index],
    ];
  }

  tournament.pokemonAuction = {
    ...auction,
    status: 'in_progress',
    currentRound: 1,
    participantOrder,
    nominatedUserIds: [],
    currentNominatorUserId: participantOrder[0],
    eligiblePokemonIds: eligibleIds,
    rosters: Object.fromEntries(participantOrder.map((userId) => [userId, []])),
    balances: Object.fromEntries(
      participantOrder.map((userId) => [userId, auction.initialBudget])
    ),
    lots: [],
    activeLotId: null,
  };
  tournament.updatedAt = new Date().toISOString();
  return { ok: true, tournament };
}

export function isAuctionBidAffordable(auction, userId, amount) {
  const balance = auction.balances[userId] ?? 0;
  const ownedCount = auction.rosters[userId]?.length ?? 0;
  const slotsAfterWin = auction.rosterSize - ownedCount - 1;
  return slotsAfterWin >= 0 && amount + slotsAfterWin <= balance;
}

export function nominateTournamentAuctionPokemon(tournament, userId, pokemonId, openingBid) {
  const auction = tournament.pokemonAuction;
  if (tournament.format !== 'pokemon_auction' || !auction) {
    return { ok: false, status: 400, error: 'Este campeonato não usa a modalidade Leilão.' };
  }
  if (auction.status !== 'in_progress') {
    return { ok: false, status: 409, error: 'O leilão não está em andamento.' };
  }
  if (auction.activeLotId) {
    return {
      ok: false,
      status: 409,
      error: 'Aguarde o leilão atual terminar antes de indicar outro Pokémon.',
    };
  }
  if (auction.currentNominatorUserId !== userId) {
    return { ok: false, status: 403, error: 'Ainda não é sua vez de indicar um Pokémon.' };
  }
  if (
    !auction.eligiblePokemonIds.includes(pokemonId) ||
    !isPokemonAllowedInTournamentRegulation(pokemonId, tournament.regulationSnapshot)
  ) {
    return { ok: false, status: 400, error: 'Este Pokémon não está disponível na regulação.' };
  }
  if (auction.lots.some((lot) => lot.pokemonId === pokemonId)) {
    return { ok: false, status: 409, error: 'Este Pokémon já foi indicado neste leilão.' };
  }
  if (!Number.isInteger(openingBid) || openingBid < 1) {
    return { ok: false, status: 400, error: 'O lance inicial deve ser um inteiro positivo.' };
  }
  if (!isAuctionBidAffordable(auction, userId, openingBid)) {
    return {
      ok: false,
      status: 400,
      error: 'Seu saldo precisa cobrir o lance e reservar ao menos 1 crédito por vaga restante.',
    };
  }

  const now = new Date();
  const openedAt = now.toISOString();
  const lot = {
    id: crypto.randomUUID(),
    round: auction.currentRound,
    pokemonId,
    nominatorUserId: userId,
    openingBid,
    highestBid: openingBid,
    highestBidderUserId: userId,
    openedAt,
    closesAt: new Date(now.getTime() + auction.durationSeconds * 1000).toISOString(),
    bids: [{ userId, amount: openingBid, createdAt: openedAt }],
    status: 'open',
  };
  auction.lots.push(lot);
  auction.activeLotId = lot.id;
  tournament.updatedAt = openedAt;
  return { ok: true, tournament };
}

export function submitTournamentAuctionBid(tournament, userId, amount) {
  const auction = tournament.pokemonAuction;
  if (tournament.format !== 'pokemon_auction' || !auction) {
    return { ok: false, status: 400, error: 'Este campeonato não usa a modalidade Leilão.' };
  }
  if (auction.status !== 'in_progress') {
    return { ok: false, status: 409, error: 'O leilão não está em andamento.' };
  }
  const lot = auction.lots.find((item) => item.id === auction.activeLotId);
  if (!lot || lot.status !== 'open') {
    return { ok: false, status: 409, error: 'Não há um Pokémon em leilão neste momento.' };
  }
  if (Date.now() >= Date.parse(lot.closesAt)) {
    return {
      ok: false,
      status: 409,
      error: 'O prazo deste leilão terminou; atualize o estado do lote.',
    };
  }
  if (!auction.participantOrder.includes(userId)) {
    return { ok: false, status: 403, error: 'Você não está inscrito neste leilão.' };
  }
  if ((auction.rosters[userId]?.length ?? 0) >= auction.rosterSize) {
    return { ok: false, status: 409, error: 'Seu elenco já está completo.' };
  }
  if (lot.highestBidderUserId === userId) {
    return { ok: false, status: 409, error: 'Você já possui o maior lance neste Pokémon.' };
  }
  if (!Number.isInteger(amount) || amount < lot.highestBid + auction.minBidIncrement) {
    return {
      ok: false,
      status: 400,
      error: `O lance deve ser de pelo menos ${lot.highestBid + auction.minBidIncrement} créditos.`,
    };
  }
  if (!isAuctionBidAffordable(auction, userId, amount)) {
    return {
      ok: false,
      status: 400,
      error: 'Seu saldo não cobre esse lance e a reserva mínima para completar o elenco.',
    };
  }
  if (!isPokemonAllowedInTournamentRegulation(lot.pokemonId, tournament.regulationSnapshot)) {
    return { ok: false, status: 400, error: 'Este Pokémon não está disponível na regulação.' };
  }

  const now = new Date();
  lot.highestBid = amount;
  lot.highestBidderUserId = userId;
  lot.closesAt = new Date(now.getTime() + auction.durationSeconds * 1000).toISOString();
  lot.bids.push({ userId, amount, createdAt: now.toISOString() });
  tournament.updatedAt = now.toISOString();
  return { ok: true, tournament };
}

export function advanceAuctionNominator(auction, previousNominatorUserId) {
  const activeUsers = auction.participantOrder.filter(
    (userId) => (auction.rosters[userId]?.length ?? 0) < auction.rosterSize
  );
  if (activeUsers.length === 0) {
    auction.status = 'completed';
    auction.currentNominatorUserId = null;
    return;
  }

  let candidates = activeUsers.filter((userId) => !auction.nominatedUserIds.includes(userId));
  if (candidates.length === 0) {
    auction.currentRound += 1;
    auction.nominatedUserIds = [];
    candidates = [...activeUsers];
  }

  const orderLength = auction.participantOrder.length;
  const previousIndex = auction.participantOrder.indexOf(previousNominatorUserId);
  candidates.sort((a, b) => {
    const aDistance =
      (auction.participantOrder.indexOf(a) - previousIndex - 1 + orderLength * 2) % orderLength;
    const bDistance =
      (auction.participantOrder.indexOf(b) - previousIndex - 1 + orderLength * 2) % orderLength;
    return aDistance - bDistance;
  });
  auction.currentNominatorUserId = candidates[0];
}

export function resolveTournamentAuctionLot(tournament) {
  const auction = tournament.pokemonAuction;
  if (tournament.format !== 'pokemon_auction' || !auction) {
    return { ok: false, status: 400, error: 'Este campeonato não usa a modalidade Leilão.' };
  }
  if (auction.status !== 'in_progress') {
    return { ok: false, status: 409, error: 'O leilão não está em andamento.' };
  }
  const lot = auction.lots.find((item) => item.id === auction.activeLotId);
  if (!lot || lot.status !== 'open') {
    return { ok: true, tournament };
  }
  if (Date.now() < Date.parse(lot.closesAt)) {
    return { ok: false, status: 409, error: 'O prazo do leilão ainda não terminou.' };
  }

  const winnerUserId = lot.highestBidderUserId;
  auction.rosters[winnerUserId] = [...(auction.rosters[winnerUserId] ?? []), lot.pokemonId];
  auction.balances[winnerUserId] = (auction.balances[winnerUserId] ?? 0) - lot.highestBid;
  lot.status = 'sold';
  lot.winnerUserId = winnerUserId;
  lot.finalPrice = lot.highestBid;
  auction.activeLotId = null;
  if (!auction.nominatedUserIds.includes(lot.nominatorUserId)) {
    auction.nominatedUserIds.push(lot.nominatorUserId);
  }
  advanceAuctionNominator(auction, lot.nominatorUserId);
  tournament.updatedAt = new Date().toISOString();
  return { ok: true, tournament };
}

export function submitTournamentAuctionLineup(
  tournament,
  userId,
  matchId,
  selectedPokemonIds,
  activePokemonIds
) {
  if (tournament.format !== 'pokemon_auction' || !tournament.pokemonAuction) {
    return { ok: false, status: 400, error: 'Este campeonato não usa a modalidade Leilão.' };
  }
  if (!Array.isArray(selectedPokemonIds) || !Array.isArray(activePokemonIds)) {
    return { ok: false, status: 400, error: 'A seleção da partida está inválida.' };
  }
  const match = tournament.matches.find((item) => item.id === matchId);
  if (
    !match ||
    (match.playerAId !== userId && match.playerBId !== userId) ||
    match.isBye ||
    match.isCompleted
  ) {
    return { ok: false, status: 403, error: 'Você não pode alterar a seleção desta partida.' };
  }
  const roster = tournament.pokemonAuction.rosters[userId] ?? [];
  if (
    roster.length !== tournament.pokemonAuction.rosterSize ||
    new Set(selectedPokemonIds).size !== tournament.pokemonAuction.selectionCount ||
    selectedPokemonIds.length !== tournament.pokemonAuction.selectionCount ||
    selectedPokemonIds.some((pokemonId) => !roster.includes(pokemonId))
  ) {
    return { ok: false, status: 400, error: 'Selecione 6 Pokémon únicos do seu elenco de 10.' };
  }
  if (
    new Set(activePokemonIds).size !== tournament.pokemonAuction.fieldCount ||
    activePokemonIds.length !== tournament.pokemonAuction.fieldCount ||
    activePokemonIds.some((pokemonId) => !selectedPokemonIds.includes(pokemonId))
  ) {
    return {
      ok: false,
      status: 400,
      error: 'Escolha 4 Pokémon únicos entre os 6 selecionados para a partida.',
    };
  }

  match.pokemonAuctionLineups = {
    ...match.pokemonAuctionLineups,
    [userId]: {
      selectedPokemonIds: [...selectedPokemonIds],
      activePokemonIds: [...activePokemonIds],
    },
  };
  tournament.updatedAt = new Date().toISOString();
  return { ok: true, tournament };
}
