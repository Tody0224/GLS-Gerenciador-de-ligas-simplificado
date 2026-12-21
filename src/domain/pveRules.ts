import { CompetitiveTeam, TeamMember } from './models/team';
import { PvEDifficulty, PvEFormat, PvERoguelikeMemberPreview } from './models/pve';
import { normalizeItemSlug } from './constants/competitiveItems';
import { MEGA_FORM_STONE_BY_SPECIES } from './constants/megaStones';

export interface PvETeamEligibility {
  eligible: boolean;
  memberCount: number;
  issues: string[];
}

/**
 * Valida rapidamente uma equipe salva no Team Builder contra as regras de um desafio/andar PvE.
 * A validação definitiva contra o simulador Showdown continua sendo executada no servidor ao iniciar.
 */
export function evaluateTeamForPvEFormat(
  team: CompetitiveTeam,
  format: PvEFormat
): PvETeamEligibility {
  const members = team.members.filter((m): m is TeamMember => m !== null);
  const issues: string[] = [];

  const minMembers = format === 'doubles' ? 4 : 1;
  if (members.length < minMembers) {
    issues.push(
      format === 'doubles'
        ? `Doubles VGC exige ao menos 4 Pokémon (atual: ${members.length}).`
        : 'A equipe precisa ter ao menos 1 Pokémon.'
    );
  }

  // Species Clause
  const seenSpecies = new Set<string>();
  const duplicateSpecies = new Set<string>();
  for (const m of members) {
    const key = String(m.speciesName || m.pokemonId)
      .toLowerCase()
      .split('-')[0];
    if (seenSpecies.has(key)) {
      duplicateSpecies.add(m.speciesName);
    }
    seenSpecies.add(key);
  }
  if (duplicateSpecies.size > 0) {
    issues.push(`Species Clause: espécie repetida (${Array.from(duplicateSpecies).join(', ')}).`);
  }

  // Item Clause em Doubles VGC
  if (format === 'doubles') {
    const seenItems = new Set<string>();
    const duplicateItems = new Set<string>();
    for (const m of members) {
      const item = (m.heldItem || '').trim().toLowerCase();
      if (!item) continue;
      if (seenItems.has(item)) {
        duplicateItems.add(m.heldItem || item);
      }
      seenItems.add(item);
    }
    if (duplicateItems.size > 0) {
      issues.push(`Item Clause (VGC): item repetido (${Array.from(duplicateItems).join(', ')}).`);
    }
  }

  // Todos os membros precisam ter ao menos 1 golpe
  const noMoves = members.filter(
    (m) => !Array.isArray(m.moves) || m.moves.filter(Boolean).length === 0
  );
  if (noMoves.length > 0) {
    issues.push(
      `${noMoves.length === 1 ? noMoves[0].speciesName : `${noMoves.length} Pokémon`} sem golpes configurados.`
    );
  }

  return {
    eligible: issues.length === 0,
    memberCount: members.length,
    issues,
  };
}

export function formatDailyDatePtBr(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-');
  return `${d}/${m}/${y}`;
}

export function deriveShowdownSpriteSlug(species?: string | null): string | null {
  const raw = String(species || '').trim();
  if (!raw) return null;
  const cleaned = raw
    .toLowerCase()
    .replace(/['’.:]/g, '')
    .replace(/\s+/g, '-');

  // Casos conhecidos com hífen no nome base que no Showdown não usam hífen
  if (cleaned === 'porygon-z') return 'porygonz';
  if (cleaned === 'ho-oh') return 'hooh';
  if (cleaned === 'jangmo-o' || cleaned === 'hakamo-o' || cleaned === 'kommo-o') {
    return cleaned.replace(/-/g, '');
  }
  if (cleaned.endsWith('-mega-x')) return cleaned.replace('-mega-x', '-megax');
  if (cleaned.endsWith('-mega-y')) return cleaned.replace('-mega-y', '-megay');
  if (cleaned.endsWith('-rapid-strike')) return cleaned.replace('-rapid-strike', '-rapidstrike');
  return cleaned;
}

export function getPvESpriteCandidates(
  dexNum: number,
  spriteId?: string | null,
  species?: string | null
): string[] {
  const urls: string[] = [];
  const slug = String(spriteId || '').trim().toLowerCase() || deriveShowdownSpriteSlug(species);

  const isBaseFormSlug = !slug || !slug.includes('-');
  if (Number.isFinite(dexNum) && dexNum > 0 && isBaseFormSlug) {
    urls.push(
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dexNum}.png`
    );
  }

  if (slug) {
    urls.push(`https://play.pokemonshowdown.com/sprites/dex/${slug}.png`);
    urls.push(`/showdown-client/ps/sprites/dex/${slug}.png`);
    urls.push(`https://play.pokemonshowdown.com/sprites/gen5/${slug}.png`);
  }

  if (Number.isFinite(dexNum) && dexNum > 0) {
    urls.push(
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${dexNum}.png`
    );
  }

  return urls;
}

export function getPvESpriteUrl(
  dexNum: number,
  spriteId?: string | null,
  species?: string | null
): string | null {
  return getPvESpriteCandidates(dexNum, spriteId, species)[0] ?? null;
}

export function getDifficultyAccentClass(difficulty: PvEDifficulty): string {
  switch (difficulty) {
    case 'master':
      return 'text-amber-400';
    case 'advanced':
      return 'text-[#38C8E8]';
    default:
      return 'text-emerald-400';
  }
}

export function formatScoreNumber(score: number): string {
  return Math.max(0, Math.round(score || 0)).toLocaleString('pt-BR');
}

const MEGA_STONE_SLUGS = new Set(Object.values(MEGA_FORM_STONE_BY_SPECIES));

const MEGA_TARGET_SPECIES_BY_STONE: Record<string, string[]> = (() => {
  const map: Record<string, string[]> = {};
  for (const [megaSpecies, stoneSlug] of Object.entries(MEGA_FORM_STONE_BY_SPECIES)) {
    const baseName = megaSpecies.replace(/-mega(-[xy]|-z)?$/, '');
    if (!map[stoneSlug]) map[stoneSlug] = [];
    map[stoneSlug].push(baseName);
  }
  return map;
})();

const STRICT_SIGNATURE_SPECIES_BY_ITEM: Record<string, string[]> = {
  'light-ball': ['pikachu'],
  'thick-club': ['cubone', 'marowak', 'marowak-alola'],
  leek: ['farfetchd', 'farfetchd-galar', 'sirfetchd'],
  'lucky-punch': ['chansey'],
  'deep-sea-tooth': ['clamperl'],
  'deep-sea-scale': ['clamperl'],
};

function normalizeSpeciesLookup(species?: string | null): string {
  return String(species || '')
    .trim()
    .toLowerCase()
    .replace(/['’.:]/g, '')
    .replace(/\s+/g, '-');
}

function validateItemForMemberClient(
  recipient: PvERoguelikeMemberPreview,
  incomingItem: string
): string | null {
  if (!incomingItem) return null;
  const slug = normalizeItemSlug(incomingItem);
  if (slug === 'eviolite' && recipient.isFinalStage) {
    return `Eviolite exige pré-evolução (${recipient.species} já é final)`;
  }
  if (
    slug === 'assault-vest' &&
    Array.isArray(recipient.movesMeta) &&
    recipient.movesMeta.some((mv) => mv.category === 'Status')
  ) {
    return `${recipient.species} tem golpe de Status (bloqueia Assault Vest)`;
  }

  const spKey = normalizeSpeciesLookup(recipient.species);
  const nextSpKey = normalizeSpeciesLookup(recipient.nextEvolutionSpecies);

  if (MEGA_STONE_SLUGS.has(slug)) {
    const allowedBases = MEGA_TARGET_SPECIES_BY_STONE[slug] || [];
    const matchesCurrentOrNext =
      allowedBases.includes(spKey) || (Boolean(nextSpKey) && allowedBases.includes(nextSpKey));
    if (recipient.isFinalStage && !matchesCurrentOrNext) {
      return `${incomingItem} é exclusiva da linha Mega correspondente`;
    }
  }

  const sigTargets = STRICT_SIGNATURE_SPECIES_BY_ITEM[slug];
  if (sigTargets) {
    const matchesSig =
      sigTargets.includes(spKey) || (Boolean(nextSpKey) && sigTargets.includes(nextSpKey));
    if (!matchesSig) {
      return `${incomingItem} é exclusiva de ${sigTargets.join(' / ')}`;
    }
  }

  return null;
}

export interface TowerItemSwapCheck {
  allowed: boolean;
  reason?: string;
}

/**
 * Valida no cliente se dois Pokémon da Torre podem trocar seus itens atuais entre si.
 * O servidor também valida com o catálogo completo da Pokédex (incluindo pré-evoluções de Mega).
 */
export function checkTowerItemSwapCompatibility(
  fromMember: PvERoguelikeMemberPreview,
  toMember: PvERoguelikeMemberPreview
): TowerItemSwapCheck {
  const itemA = (fromMember.item || '').trim();
  const itemB = (toMember.item || '').trim();

  if (!itemA && !itemB) {
    return { allowed: false, reason: 'Nenhum item equipado' };
  }
  if (normalizeItemSlug(itemA) === normalizeItemSlug(itemB)) {
    return { allowed: false, reason: 'Mesmo item' };
  }

  const errB = validateItemForMemberClient(toMember, itemA);
  if (errB) return { allowed: false, reason: errB };

  const errA = validateItemForMemberClient(fromMember, itemB);
  if (errA) return { allowed: false, reason: errA };

  return { allowed: true };
}

/**
 * Valida no cliente se um item da Mochila (6 slots) pode ser equipado em um Pokémon da equipe.
 */
export function checkTowerInventoryEquipCompatibility(
  recipient: PvERoguelikeMemberPreview,
  itemName: string,
  party: PvERoguelikeMemberPreview[] = [],
  recipientIndex = -1
): TowerItemSwapCheck {
  const cleaned = (itemName || '').trim();
  if (!cleaned) {
    return { allowed: false, reason: 'Item inválido' };
  }
  const incomingSlug = normalizeItemSlug(cleaned);
  if (recipient.item && normalizeItemSlug(recipient.item) === incomingSlug) {
    return { allowed: false, reason: 'Já equipado' };
  }
  const duplicateHolder = party.find(
    (other, idx) =>
      idx !== recipientIndex && other.item && normalizeItemSlug(other.item) === incomingSlug
  );
  if (duplicateHolder) {
    return {
      allowed: false,
      reason: `Item Clause (${duplicateHolder.species} já usa)`,
    };
  }
  const memberErr = validateItemForMemberClient(recipient, cleaned);
  if (memberErr) {
    return { allowed: false, reason: memberErr };
  }
  return { allowed: true };
}
