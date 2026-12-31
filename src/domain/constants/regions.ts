export type PokemonRegionId =
  | 'kanto'
  | 'johto'
  | 'hoenn'
  | 'sinnoh'
  | 'unova'
  | 'kalos'
  | 'alola'
  | 'galar'
  | 'hisui'
  | 'paldea';

export interface PokemonRegionInfo {
  id: PokemonRegionId;
  label: string;
  generation: number;
  dexRange: readonly [number, number];
  keywords: ReadonlyArray<string>;
}

export const POKEMON_REGIONS: ReadonlyArray<PokemonRegionInfo> = [
  {
    id: 'kanto',
    label: 'Kanto',
    generation: 1,
    dexRange: [1, 151],
    keywords: ['kanto', 'gen 1', 'gen1', 'geracao 1', '1a geracao'],
  },
  {
    id: 'johto',
    label: 'Johto',
    generation: 2,
    dexRange: [152, 251],
    keywords: ['johto', 'gen 2', 'gen2', 'geracao 2', '2a geracao'],
  },
  {
    id: 'hoenn',
    label: 'Hoenn',
    generation: 3,
    dexRange: [252, 386],
    keywords: ['hoenn', 'gen 3', 'gen3', 'geracao 3', '3a geracao'],
  },
  {
    id: 'sinnoh',
    label: 'Sinnoh',
    generation: 4,
    dexRange: [387, 493],
    keywords: ['sinnoh', 'sinoh', 'gen 4', 'gen4', 'geracao 4', '4a geracao'],
  },
  {
    id: 'unova',
    label: 'Unova',
    generation: 5,
    dexRange: [494, 649],
    keywords: ['unova', 'gen 5', 'gen5', 'geracao 5', '5a geracao'],
  },
  {
    id: 'kalos',
    label: 'Kalos',
    generation: 6,
    dexRange: [650, 721],
    keywords: ['kalos', 'gen 6', 'gen6', 'geracao 6', '6a geracao'],
  },
  {
    id: 'alola',
    label: 'Alola',
    generation: 7,
    dexRange: [722, 809],
    keywords: ['alola', 'gen 7', 'gen7', 'geracao 7', '7a geracao'],
  },
  {
    id: 'galar',
    label: 'Galar',
    generation: 8,
    dexRange: [810, 898],
    keywords: ['galar', 'gen 8', 'gen8', 'geracao 8', '8a geracao'],
  },
  {
    id: 'hisui',
    label: 'Hisui',
    generation: 8,
    dexRange: [899, 905],
    keywords: ['hisui', 'legends arceus', 'arceus', 'gen 8'],
  },
  {
    id: 'paldea',
    label: 'Paldea',
    generation: 9,
    dexRange: [906, 1025],
    keywords: ['paldea', 'gen 9', 'gen9', 'geracao 9', '9a geracao'],
  },
];

const REGION_BY_ID: Readonly<Record<PokemonRegionId, PokemonRegionInfo>> =
  Object.fromEntries(POKEMON_REGIONS.map((region) => [region.id, region])) as Record<
    PokemonRegionId,
    PokemonRegionInfo
  >;

const REGIONAL_FORM_SUFFIXES: ReadonlyArray<{ token: string; region: PokemonRegionId }> = [
  { token: 'hisui', region: 'hisui' },
  { token: 'paldea', region: 'paldea' },
  { token: 'galar', region: 'galar' },
  { token: 'alola', region: 'alola' },
];

export function getPokemonRegionInfo(regionId: PokemonRegionId): PokemonRegionInfo {
  return REGION_BY_ID[regionId];
}

export function getPokemonRegionLabel(regionId: PokemonRegionId): string {
  return REGION_BY_ID[regionId]?.label ?? regionId;
}

export function resolvePokemonRegion(pokemon: {
  id: number;
  name: string;
  dexNumber?: number;
}): PokemonRegionId | null {
  const parts = pokemon.name.toLowerCase().split('-');
  for (let i = 0; i < REGIONAL_FORM_SUFFIXES.length; i++) {
    const entry = REGIONAL_FORM_SUFFIXES[i];
    if (parts.includes(entry.token)) {
      return entry.region;
    }
  }

  const dex = pokemon.dexNumber ?? pokemon.id;
  if (!Number.isFinite(dex) || dex <= 0) return null;

  for (let i = 0; i < POKEMON_REGIONS.length; i++) {
    const region = POKEMON_REGIONS[i];
    const [min, max] = region.dexRange;
    if (dex >= min && dex <= max) {
      return region.id;
    }
  }

  return null;
}

export function matchesPokemonRegions(
  pokemon: { id: number; name: string; dexNumber?: number },
  selectedRegions: ReadonlyArray<PokemonRegionId>
): boolean {
  if (selectedRegions.length === 0) return true;
  const region = resolvePokemonRegion(pokemon);
  return region !== null && selectedRegions.includes(region);
}
