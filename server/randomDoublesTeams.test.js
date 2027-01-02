import { describe, expect, it } from 'vitest';
import pokemonShowdown from 'pokemon-showdown';
import {
  buildRandomDoublesFormatString,
  generateRandomDoublesTeam,
  RANDOM_DOUBLES_CUSTOM_RULES,
  RANDOM_DOUBLES_TEAM_SIZE,
  startTournamentRandomDoubles,
  updateRandomDoublesParticipantTeam,
} from './randomDoublesTeams.js';
import { toPublicTournament } from './tournamentModes.js';
import {
  serializeTeamSnapshotToPokePaste,
  ShowdownBridge,
} from './showdownBridge.js';
import { packPokePaste, validateTeamAgainstFormat } from './showdownLocalServer.js';

const { BattleStream, getPlayerStreams } = pokemonShowdown;

const ORDERED_STATS = ['hp', 'attack', 'defense', 'specialAttack', 'specialDefense', 'speed'];

const TEST_SLUG_TO_SHOWDOWN = {
  'ogerpon-wellspring-mask': 'Ogerpon-Wellspring',
  'ogerpon-hearthflame-mask': 'Ogerpon-Hearthflame',
  'ogerpon-cornerstone-mask': 'Ogerpon-Cornerstone',
  'indeedee-female': 'Indeedee-F',
  'basculegion-female': 'Basculegion-F',
  'meowstic-female': 'Meowstic-F',
  'oinkologne-female': 'Oinkologne-F',
  'maushold-family-of-four': 'Maushold-Four',
  'darmanitan-galar-standard': 'Darmanitan-Galar',
  'necrozma-dusk': 'Necrozma-Dusk-Mane',
  'necrozma-dawn': 'Necrozma-Dawn-Wings',
  'tauros-paldea-combat-breed': 'Tauros-Paldea-Combat',
  'tauros-paldea-blaze-breed': 'Tauros-Paldea-Blaze',
  'tauros-paldea-aqua-breed': 'Tauros-Paldea-Aqua',
};

function serializeSnapshotToPaste(teamSnapshot) {
  return teamSnapshot.members
    .map((m) => {
      const speciesDisplay = TEST_SLUG_TO_SHOWDOWN[m.speciesName] || m.speciesName.replace(/-/g, ' ');
      const header = m.heldItem
        ? `${speciesDisplay} @ ${m.heldItem.replace(/-/g, ' ')}`
        : speciesDisplay;
      const evParts = ORDERED_STATS.filter((k) => Number(m.evs[k] || 0) > 0).map((k) => {
        const label =
          k === 'hp'
            ? 'HP'
            : k === 'attack'
            ? 'Atk'
            : k === 'defense'
            ? 'Def'
            : k === 'specialAttack'
            ? 'SpA'
            : k === 'specialDefense'
            ? 'SpD'
            : 'Spe';
        return `${m.evs[k]} ${label}`;
      });
      const ivParts = ORDERED_STATS.filter((k) => Number(m.ivs[k] ?? 31) !== 31).map((k) => {
        const label =
          k === 'hp'
            ? 'HP'
            : k === 'attack'
            ? 'Atk'
            : k === 'defense'
            ? 'Def'
            : k === 'specialAttack'
            ? 'SpA'
            : k === 'specialDefense'
            ? 'SpD'
            : 'Spe';
        return `${m.ivs[k]} ${label}`;
      });
      return [
        header,
        `Ability: ${m.ability.replace(/-/g, ' ')}`,
        `Level: ${m.level}`,
        ...(evParts.length ? [`EVs: ${evParts.join(' / ')}`] : []),
        `${m.nature.charAt(0).toUpperCase() + m.nature.slice(1)} Nature`,
        ...(ivParts.length ? [`IVs: ${ivParts.join(' / ')}`] : []),
        ...m.moves.map((mv) => `- ${mv.replace(/-/g, ' ')}`),
      ].join('\n');
    })
    .join('\n\n');
}

function makeBaseTournament(overrides = {}) {
  return {
    id: 't-random-1',
    name: 'Copa Random Doubles',
    description: '',
    format: 'random_doubles',
    maxParticipants: 8,
    organizerUserId: 'org-1',
    organizerUsername: 'Organizador',
    status: 'inscricoes_abertas',
    inviteCode: 'PK-RND104',
    seriesFormat: 'MD1',
    topCutSize: 4,
    totalSwissRounds: 3,
    currentSwissRound: 0,
    regulationSnapshot: {
      id: 'reg-vgc',
      name: 'VGC Paldea',
      description: '',
      generation: 9,
      versionGroup: 'scarlet-violet',
      battleFormat: 'doubles',
      ruleType: 'allow_all_except_banned',
      allowedPokemonIds: [],
      bannedPokemonIds: [150, 382, 383, 384, 888, 889, 890, 1007, 1008],
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    pokemonVoteOverrides: {},
    participants: [
      { userId: 'org-1', username: 'Organizador', joinedAt: '2026-01-01T00:00:00.000Z', teamStatus: 'pending', teamName: '', teamSnapshot: null, teamPreview: [], matchPoints: 0, wins: 0, losses: 0, ties: 0, gamesWon: 0, gamesLost: 0, opponentIds: [], hadBye: false },
      { userId: 'p-2', username: 'Treinador2', joinedAt: '2026-01-01T00:01:00.000Z', teamStatus: 'pending', teamName: '', teamSnapshot: null, teamPreview: [], matchPoints: 0, wins: 0, losses: 0, ties: 0, gamesWon: 0, gamesLost: 0, opponentIds: [], hadBye: false },
      { userId: 'p-3', username: 'Treinador3', joinedAt: '2026-01-01T00:02:00.000Z', teamStatus: 'pending', teamName: '', teamSnapshot: null, teamPreview: [], matchPoints: 0, wins: 0, losses: 0, ties: 0, gamesWon: 0, gamesLost: 0, opponentIds: [], hadBye: false },
    ],
    matches: [],
    championUserId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Random Doubles backend engine', () => {
  it('gera 10 Pokémon únicos com itens únicos respeitando banimentos e votos', () => {
    const tournament = makeBaseTournament({
      pokemonVoteOverrides: { '149': 'ban' },
    });
    const result = generateRandomDoublesTeam({
      tournament,
      ownerUserId: 'org-1',
    });

    expect(result.teamSnapshot.members).toHaveLength(RANDOM_DOUBLES_TEAM_SIZE);
    expect(result.teamPreview).toHaveLength(RANDOM_DOUBLES_TEAM_SIZE);

    const ids = result.teamSnapshot.members.map((m) => m.pokemonId);
    expect(new Set(ids).size).toBe(RANDOM_DOUBLES_TEAM_SIZE);
    expect(ids).not.toContain(149);
    expect(ids).not.toContain(1007);

    const items = result.teamSnapshot.members.map((m) => m.heldItem).filter(Boolean);
    expect(new Set(items).size).toBe(items.length);

    for (const member of result.teamSnapshot.members) {
      expect(member.level).toBe(50);
      expect(member.moves.length).toBeGreaterThanOrEqual(1);
      expect(member.moves.length).toBeLessThanOrEqual(4);
    }

    const format = buildRandomDoublesFormatString(tournament.regulationSnapshot);
    const paste = serializeSnapshotToPaste(result.teamSnapshot);
    expect(validateTeamAgainstFormat(paste, format)).toEqual([]);
  });

  it('respeita pool fechado (only_selected) e converte EVs para Champions SP', () => {
    const allowedIds = [
      3, 6, 9, 25, 59, 65, 94, 130, 143, 149, 212, 248,
    ];
    const tournament = makeBaseTournament({
      regulationSnapshot: {
        id: 'reg-champ-only',
        name: 'Champions Pool Fechado',
        description: '',
        generation: 9,
        versionGroup: 'champions',
        battleFormat: 'doubles',
        ruleType: 'only_selected',
        allowedPokemonIds: allowedIds,
        bannedPokemonIds: [],
        statSystem: 'champions_sp',
        allowedMechanics: ['mega'],
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      pokemonVoteOverrides: { '25': 'ban', '282': 'unban' },
    });

    const result = generateRandomDoublesTeam({ tournament, ownerUserId: 'org-1' });
    expect(result.teamSnapshot.statSystem).toBe('champions_sp');
    expect(result.teamSnapshot.members).toHaveLength(10);

    const allowedWithVotes = new Set([...allowedIds.filter((id) => id !== 25), 282]);
    for (const member of result.teamSnapshot.members) {
      expect(allowedWithVotes.has(member.pokemonId)).toBe(true);
      const totalSp = ORDERED_STATS.reduce((sum, key) => sum + Number(member.evs[key] || 0), 0);
      expect(totalSp).toBeLessThanOrEqual(66);
      for (const key of ORDERED_STATS) {
        expect(member.evs[key]).toBeLessThanOrEqual(32);
        expect(member.ivs[key]).toBe(31);
      }
    }

    const format = buildRandomDoublesFormatString(tournament.regulationSnapshot);
    expect(format).toContain('gen9championsdoublescustomgame');
    expect(validateTeamAgainstFormat(serializeSnapshotToPaste(result.teamSnapshot), format)).toEqual([]);
  });

  it('recusa sortear quando only_selected possui menos de 10 espécies elegíveis', () => {
    const tournament = makeBaseTournament({
      regulationSnapshot: {
        id: 'reg-too-small',
        name: 'Pool Insuficiente',
        description: '',
        generation: 9,
        versionGroup: 'scarlet-violet',
        battleFormat: 'doubles',
        ruleType: 'only_selected',
        allowedPokemonIds: [1, 4, 7, 25],
        bannedPokemonIds: [],
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    });

    const started = startTournamentRandomDoubles(tournament, 'org-1');
    expect(started.ok).toBe(false);
    expect(started.status).toBe(400);
    expect(started.error).toContain('10');
  });

  it('inicia Random Doubles, gera Rodada 1, redige times rivais e expõe salas ao vivo', () => {
    const tournament = makeBaseTournament({
      participants: [
        ...makeBaseTournament().participants,
        { userId: 'kicked-1', username: 'Expulso', joinedAt: '2026-01-01T00:03:00.000Z', teamStatus: 'pending', teamName: '', teamSnapshot: null, teamPreview: [], matchPoints: 0, wins: 0, losses: 0, ties: 0, gamesWon: 0, gamesLost: 0, opponentIds: [], hadBye: false, isKicked: true },
      ],
    });

    const started = startTournamentRandomDoubles(tournament, 'org-1');
    expect(started.ok).toBe(true);
    expect(tournament.status).toBe('suico_em_andamento');
    expect(tournament.currentSwissRound).toBe(1);
    expect(tournament.participants).toHaveLength(3);
    expect(tournament.matches).toHaveLength(2); // 1 confronto + 1 BYE

    for (const participant of tournament.participants) {
      expect(participant.teamStatus).toBe('submitted');
      expect(participant.teamSnapshot.members).toHaveLength(10);
      expect(participant.teamPreview).toHaveLength(10);
    }

    const activeMatch = tournament.matches.find((m) => !m.isBye);
    const byeMatch = tournament.matches.find((m) => m.isBye);
    expect(activeMatch).toBeDefined();
    expect(byeMatch).toBeDefined();

    const liveMap = new Map([
      [activeMatch.id, 'battle-gen9doublescustomgame-99'],
      [byeMatch.id, 'battle-should-not-attach'],
    ]);

    const publicForP2 = toPublicTournament(tournament, 'p-2', liveMap);
    const p2Self = publicForP2.participants.find((p) => p.userId === 'p-2');
    const orgView = publicForP2.participants.find((p) => p.userId === 'org-1');
    expect(p2Self.teamSnapshot).not.toBeNull();
    expect(orgView.teamSnapshot).toBeNull();
    expect(orgView.teamPreview).toHaveLength(10);

    const publicActiveMatch = publicForP2.matches.find((m) => m.id === activeMatch.id);
    const publicByeMatch = publicForP2.matches.find((m) => m.id === byeMatch.id);
    expect(publicActiveMatch.showdownBattleRoomId).toBe('battle-gen9doublescustomgame-99');
    expect(publicByeMatch.showdownBattleRoomId).toBeUndefined();
  });

  it('ShowdownBridge força equipe sorteada, registra sala ao vivo e executa batalha 10->4 no BattleStream', async () => {
    const tournament = makeBaseTournament({
      participants: makeBaseTournament().participants.slice(0, 2),
    });
    const started = startTournamentRandomDoubles(tournament, 'org-1');
    expect(started.ok).toBe(true);

    const match = tournament.matches[0];
    const bridge = new ShowdownBridge({
      updateTournamentAtomically: async () => ({ ok: true, tournament }),
    });

    const format = bridge.buildFormatString(tournament);
    expect(format).toContain(RANDOM_DOUBLES_CUSTOM_RULES);

    // Mesmo enviando fallbackTeamSnapshot inválido, random_doubles usa o time sorteado no servidor
    const sessionA = bridge.preparePlayerSession({
      tournament,
      match,
      userId: match.playerAId,
      fallbackTeamSnapshot: { members: [] },
    });
    const sessionB = bridge.preparePlayerSession({
      tournament,
      match,
      userId: match.playerBId,
      fallbackTeamSnapshot: { members: [] },
    });
    expect(sessionA.bothPlayersReady).toBe(false);
    expect(sessionB.bothPlayersReady).toBe(true);

    bridge.registerBattleRoom(tournament.id, match.id, 'battle-gen9doublescustomgame-77', 1);
    const liveMap = bridge.getLiveTournamentMatchRoomMap(tournament.id);
    expect(liveMap.get(match.id)).toBe('battle-gen9doublescustomgame-77');

    // Executa batalha real no BattleStream do Showdown com os dois times de 10 escolhendo 4 gerados pelo bridge
    const pA = tournament.participants.find((p) => p.userId === match.playerAId);
    const pB = tournament.participants.find((p) => p.userId === match.playerBId);
    const p1Packed = packPokePaste(sessionA.pokePasteText, format);
    const p2Packed = packPokePaste(sessionB.pokePasteText, format);

    const stream = new BattleStream();
    const streams = getPlayerStreams(stream);
    let p1PreviewCount = 0;
    let p1MaxPick = 0;
    let p1Turn1Active = 0;
    let p1BroughtCount = 0;

    const p1Task = (async () => {
      for await (const chunk of streams.p1) {
        const reqLine = chunk.split('\n').find((l) => l.startsWith('|request|'));
        if (!reqLine) continue;
        const req = JSON.parse(reqLine.slice('|request|'.length));
        if (req.teamPreview) {
          p1PreviewCount = req.side.pokemon.length;
          p1MaxPick = req.maxChosenTeamSize;
          await streams.p1.write('team 1234');
        } else if (req.active) {
          p1Turn1Active = req.active.length;
          p1BroughtCount = req.side.pokemon.length;
          break;
        }
      }
    })();

    const p2Task = (async () => {
      for await (const chunk of streams.p2) {
        const reqLine = chunk.split('\n').find((l) => l.startsWith('|request|'));
        if (!reqLine) continue;
        const req = JSON.parse(reqLine.slice('|request|'.length));
        if (req.teamPreview) {
          await streams.p2.write('team 1234');
        } else if (req.active) {
          break;
        }
      }
    })();

    await streams.omniscient.write(
      `>start ${JSON.stringify({ formatid: format })}\n` +
        `>player p1 ${JSON.stringify({ name: pA.username, team: p1Packed })}\n` +
        `>player p2 ${JSON.stringify({ name: pB.username, team: p2Packed })}`
    );
    await Promise.all([p1Task, p2Task]);
    stream.destroy();

    expect(p1PreviewCount).toBe(10);
    expect(p1MaxPick).toBe(4);
    expect(p1Turn1Active).toBe(2);
    expect(p1BroughtCount).toBe(4);
  }, 20000);

  it('respeita excludedTags ao sortear equipe de Random Doubles', () => {
    const tournament = makeBaseTournament({
      regulationSnapshot: {
        id: 'reg-no-paradox-ub',
        name: 'Sem Paradox/UB/Lendários',
        description: '',
        generation: 9,
        versionGroup: 'scarlet-violet',
        battleFormat: 'doubles',
        ruleType: 'allow_all_except_banned',
        excludedTags: ['no_legendaries', 'no_mythicals', 'no_ultra_beasts', 'no_paradox'],
        allowedPokemonIds: [],
        bannedPokemonIds: [],
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    });

    const forbiddenIds = new Set([145, 150, 151, 793, 798, 987, 991, 1007, 1008, 1020, 1021, 1022, 1023]);
    for (let i = 0; i < 3; i += 1) {
      const drawn = generateRandomDoublesTeam({ tournament, ownerUserId: 'org-1' });
      expect(drawn.teamSnapshot.members).toHaveLength(10);
      for (const member of drawn.teamSnapshot.members) {
        expect(forbiddenIds.has(member.pokemonId)).toBe(false);
      }
    }
  });

  it('permite editar builds dos 10 Pokémon sorteados mas bloqueia troca de espécie ou Item Clause', () => {
    const tournament = makeBaseTournament({
      participants: makeBaseTournament().participants.slice(0, 2),
    });
    const started = startTournamentRandomDoubles(tournament, 'org-1');
    expect(started.ok).toBe(true);

    const pA = tournament.participants[0];
    const clonedMembers = structuredClone(pA.teamSnapshot.members);
    clonedMembers[0].nickname = 'Líder';
    clonedMembers[0].evs = {
      hp: 252,
      attack: 0,
      defense: 0,
      specialAttack: 4,
      specialDefense: 0,
      speed: 252,
    };

    const validUpdate = updateRandomDoublesParticipantTeam({
      tournament,
      userId: pA.userId,
      teamSnapshot: { ...pA.teamSnapshot, members: clonedMembers },
      serializeTeamSnapshot: serializeTeamSnapshotToPokePaste,
    });
    expect(validUpdate.ok).toBe(true);
    expect(pA.teamSnapshot.members[0].nickname).toBe('Líder');

    // Bloqueia Item Clause duplicado
    const dupItemMembers = structuredClone(pA.teamSnapshot.members);
    dupItemMembers[0].heldItem = 'focus-sash';
    dupItemMembers[1].heldItem = 'focus-sash';
    const dupItemResult = updateRandomDoublesParticipantTeam({
      tournament,
      userId: pA.userId,
      teamSnapshot: { ...pA.teamSnapshot, members: dupItemMembers },
      serializeTeamSnapshot: serializeTeamSnapshotToPokePaste,
    });
    expect(dupItemResult.ok).toBe(false);
    expect(dupItemResult.error).toContain('Item Clause');

    // Bloqueia troca de espécie sorteada
    const swappedMembers = structuredClone(pA.teamSnapshot.members);
    swappedMembers[0] = {
      ...swappedMembers[0],
      pokemonId: 99999,
      speciesName: 'pikachu',
    };
    const swapResult = updateRandomDoublesParticipantTeam({
      tournament,
      userId: pA.userId,
      teamSnapshot: { ...pA.teamSnapshot, members: swappedMembers },
      serializeTeamSnapshot: serializeTeamSnapshotToPokePaste,
    });
    expect(swapResult.ok).toBe(false);
    expect(swapResult.error).toContain('10 Pokémon sorteados');
  });
});

