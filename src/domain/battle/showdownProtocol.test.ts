import { describe, expect, it } from 'vitest';
import {
  applyBattleChunk,
  createBattleState,
  parseCondition,
  parseDetails,
  parseIdent,
} from './showdownProtocol';
import { getBattleSprite, toSpriteId } from './battleSprites';

describe('showdownProtocol', () => {
  it('interpreta identificador, detalhes e condição', () => {
    expect(parseIdent('p2a: Garchomp')).toEqual({ side: 'p2', slot: 'a', name: 'Garchomp' });
    expect(parseDetails('Landorus-Therian, L50, M, shiny')).toEqual({
      species: 'Landorus-Therian',
      level: 50,
      shiny: true,
    });
    expect(parseCondition('75/100 par')).toEqual({ hpPercent: 75, fainted: false, status: 'par' });
    expect(parseCondition('0 fnt').fainted).toBe(true);
  });

  it('monta o estado de uma batalha a partir das linhas', () => {
    const state = applyBattleChunk(
      createBattleState(),
      [
        '|player|p1|Ash|1|',
        '|player|p2|Gary|2|',
        '|switch|p1a: Pikachu|Pikachu, L50|100/100',
        '|switch|p2a: Garchomp|Garchomp, L50|100/100',
        '|turn|1',
        '|move|p1a: Pikachu|Thunderbolt|p2a: Garchomp',
        '|-damage|p2a: Garchomp|40/100',
        '|-status|p2a: Garchomp|par',
        '|-boost|p1a: Pikachu|spa|2',
        '|-weather|RainDance',
        '|turn|2',
      ].join('\n'),
    );
    const garchomp = state.sides.p2.active.a;
    expect(state.turn).toBe(2);
    expect(state.weather).toBe('RainDance');
    expect(garchomp?.hpPercent).toBe(40);
    expect(garchomp?.status).toBe('par');
    expect(state.sides.p1.active.a?.boosts.spa).toBe(2);
    expect(state.log).toContain('Pikachu usou Thunderbolt!');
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
