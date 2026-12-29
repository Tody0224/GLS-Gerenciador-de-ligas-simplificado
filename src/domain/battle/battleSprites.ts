/**
 * Resolve a URL do sprite animado do Showdown (série "ani", com todas as gerações).
 * A cadeia de fallback é: animado -> estático (dex) para nunca mostrar imagem quebrada.
 */

const SPRITE_BASE = 'https://play.pokemonshowdown.com/sprites';

export type SpriteSide = 'front' | 'back';

/** "Landorus-Therian" -> "landorus-therian"; "Mr. Mime" -> "mrmime"; "Farfetch’d" -> "farfetchd". */
export function toSpriteId(species: string): string {
  return species
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+$/g, '');
}

export interface SpriteSources {
  /** URL principal (GIF animado). */
  primary: string;
  /** URL alternativa estática, usada se o GIF falhar. */
  fallback: string;
}

export function getBattleSprite(species: string, side: SpriteSide, shiny = false): SpriteSources {
  const id = toSpriteId(species);
  const folder = `${side === 'back' ? 'ani-back' : 'ani'}${shiny ? '-shiny' : ''}`;
  return {
    primary: `${SPRITE_BASE}/${folder}/${id}.gif`,
    fallback: `${SPRITE_BASE}/dex${shiny ? '-shiny' : ''}/${id}.png`,
  };
}
