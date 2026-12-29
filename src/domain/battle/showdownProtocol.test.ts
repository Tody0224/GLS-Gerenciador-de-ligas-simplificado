import { describe, expect, it } from 'vitest';
import {
  applyBattleChunk,
  createBattleState,
  moveNeedsTargetInDoubles,
  parseBattleRequest,
  parseCondition,
  parseDetails,
  parseIdent,
} from './showdownProtocol';
import { getBattleSprite, toSpriteId } from './battleSprites';

describe('showdownProtocol', () => {
  it('interpreta identificador, detalhes e condição', () => {
    expect(parseIdent('p2a: Garchomp')).toEqual({ side: 'p2', slot: 'a', name: 'Garchomp' });
    expect(parseIdent('p1b: Flutter Mane')).toEqual({ side: 'p1', slot: 'b', name: 'Flutter Mane' });
    expect(parseDetails('Landorus-Therian, L50, M, shiny')).toEqual({
      species: 'Landorus-Therian',
      level: 50,
      shiny: true,
    });
    expect(parseCondition('75/100 par')).toEqual({
      hpPercent: 75,
      hpText: '75/100',
      fainted: false,
      status: 'par',
    });
    expect(parseCondition('0 fnt').fainted).toBe(true);
  });

  it('monta o estado de uma batalha a partir das linhas', () => {
    const state = applyBattleChunk(
      createBattleState(),
      [
        '|player|p1|Ash|1|',
        '|player|p2|Gary|2|',
        '|poke|p1|Pikachu, L50|',
        '|poke|p2|Garchomp, L50|',
        '|switch|p1a: Pikachu|Pikachu, L50|100/100',
        '|switch|p2a: Garchomp|Garchomp, L50|100/100',
        '|turn|1',
        '|move|p1a: Pikachu|Thunderbolt|p2a: Garchomp',
        '|-damage|p2a: Garchomp|40/100',
        '|-supereffective|p2a: Garchomp',
        '|-status|p2a: Garchomp|par',
        '|-boost|p1a: Pikachu|spa|2',
        '|-weather|RainDance',
        '|-sidestart|p2: Gary|move: Stealth Rock',
        '|turn|2',
      ].join('\n'),
    );
    const garchomp = state.sides.p2.active.a;
    expect(state.turn).toBe(2);
    expect(state.weather).toBe('RainDance');
    expect(garchomp?.hpPercent).toBe(40);
    expect(garchomp?.status).toBe('par');
    expect(state.sides.p1.active.a?.boosts.spa).toBe(2);
    expect(state.sides.p2.sideConditions).toContain('Stealth Rock');
    expect(state.lastFeedback?.kind).toBe('super');
    expect(state.log).toContain('Pikachu usou Thunderbolt!');
  });

  it('suporta duplas, troca de forma, tera e limpeza de boosts', () => {
    const state = applyBattleChunk(
      createBattleState(),
      [
        '|gametype|doubles',
        '|switch|p1a: Incineroar|Incineroar, L50|100/100',
        '|switch|p1b: Flutter Mane|Flutter Mane, L50|100/100',
        '|detailschange|p1a: Incineroar|Incineroar-Mega, L50',
        '|-terastallize|p1b: Flutter Mane|Fairy',
        '|-boost|p1a: Incineroar|atk|2',
        '|-clearallboost',
      ].join('\n'),
    );
    expect(state.gametype).toBe('doubles');
    expect(state.sides.p1.active.a?.species).toBe('Incineroar-Mega');
    expect(state.sides.p1.active.a?.boosts).toEqual({});
    expect(state.sides.p1.active.b?.teraType).toBe('Fairy');
  });

  it('interpreta |request| completo com golpes, PP e Pokémon da equipe', () => {
    const rawRequest = JSON.stringify({
      rqid: 4,
      active: [
        {
          canMegaEvo: true,
          moves: [
            { move: 'Earthquake', id: 'earthquake', pp: 16, maxpp: 16, target: 'allAdjacent' },
            { move: 'Dragon Claw', id: 'dragonclaw', pp: 24, maxpp: 24, target: 'normal' },
          ],
        },
      ],
      side: {
        name: 'Ash',
        id: 'p1',
        pokemon: [
          {
            ident: 'p1: Garchomp',
            details: 'Garchomp, L50, M',
            condition: '150/183',
            active: true,
            stats: { atk: 182 },
            moves: ['earthquake', 'dragonclaw'],
            baseAbility: 'roughskin',
            item: 'garchompite',
          },
        ],
      },
    });

    const parsed = parseBattleRequest(rawRequest);
    expect(parsed?.rqid).toBe(4);
    expect(parsed?.active?.[0]?.canMegaEvo).toBe(true);
    expect(parsed?.side.pokemon[0].hpPercent).toBe(82);
    expect(parsed?.side.pokemon[0].hpText).toBe('150/183');

    const state = applyBattleChunk(createBattleState(), `|request|${rawRequest}`);
    expect(state.request?.side.name).toBe('Ash');
  });

  it('identifica golpes que precisam de alvo manual em Doubles', () => {
    expect(moveNeedsTargetInDoubles('normal')).toBe(true);
    expect(moveNeedsTargetInDoubles('adjacentFoe')).toBe(true);
    expect(moveNeedsTargetInDoubles('allAdjacentFoes')).toBe(false);
    expect(moveNeedsTargetInDoubles('self')).toBe(false);
  });

  it('registra desmaio e vencedor, e limita boosts a ±6', () => {
    let state = applyBattleChunk(
      createBattleState(),
      '|switch|p1a: Eevee|Eevee, L5|100/100\n|-boost|p1a: Eevee|atk|6\n|-boost|p1a: Eevee|atk|3',
    );
    expect(state.sides.p1.active.a?.boosts.atk).toBe(6);
    state = applyBattleChunk(state, '|faint|p1a: Eevee\n|win|Gary');
    expect(state.sides.p1.active.a?.fainted).toBe(true);
    expect(state.winner).toBe('Gary');
    expect(state.request).toBeNull();
  });

  it('ignora linhas desconhecidas sem quebrar', () => {
    const state = createBattleState();
    expect(applyBattleChunk(state, '|upkeep\n|-foo|bar\ntexto solto')).toEqual(state);
  });
});

describe('battleSprites', () => {
  it('normaliza ids de espécie e formas', () => {
    expect(toSpriteId('Landorus-Therian')).toBe('landorus-therian');
    expect(toSpriteId('Mr. Mime')).toBe('mrmime');
    expect(toSpriteId("Farfetch'd")).toBe('farfetchd');
  });

  it('usa a série animada com fallback estático', () => {
    const front = getBattleSprite('Garchomp', 'front');
    expect(front.primary).toContain('/ani/garchomp.gif');
    expect(front.fallback).toContain('/dex/garchomp.png');
    expect(getBattleSprite('Garchomp', 'back', true).primary).toContain('/ani-back-shiny/');
  });
});
