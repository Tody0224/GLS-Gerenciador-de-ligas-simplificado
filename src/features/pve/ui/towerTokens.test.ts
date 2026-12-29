import { describe, expect, it } from 'vitest';
import {
  MAP_LEGEND_ORDER,
  rarityFromAugmentTier,
  TOWER_RARITY_TOKENS,
  TOWER_SYMBOLS,
} from './towerTokens';

describe('towerTokens', () => {
  it('mapeia tiers de Augment para tokens de raridade', () => {
    expect(rarityFromAugmentTier('silver')).toBe('rare');
    expect(rarityFromAugmentTier('gold')).toBe('epic');
    expect(rarityFromAugmentTier('prismatic')).toBe('legendary');
    expect(TOWER_RARITY_TOKENS.legendary.label).toBe('Prismático');
  });

  it('mantém todos os símbolos da legenda com rótulo curto e tooltip', () => {
    for (const id of MAP_LEGEND_ORDER) {
      const symbol = TOWER_SYMBOLS[id];
      expect(symbol).toBeDefined();
      expect(symbol.shortLabel.length).toBeGreaterThan(0);
      expect(symbol.shortLabel.length).toBeLessThanOrEqual(12);
      expect(symbol.hint.length).toBeGreaterThan(5);
    }
  });
});
