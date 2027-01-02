import { Regulation } from '../models/regulation';
import { CompetitiveTeam } from '../models/team';
import { TeamPreviewPokemon } from '../models/tournament';
import { sanitizeRegulationExclusionTags } from '../constants/regulationExclusionTags';
import { getOfficialSpriteUrl } from '../../services/pokeapi/endpoints';

/**
 * Gera a projeção pública da equipe contendo APENAS ID, nome da espécie e sprite
 * dos Pokémon inscritos. Golpes, itens, habilidades, Nature, EVs e IVs permanecem ocultos.
 */
export function buildTeamPreview(team: CompetitiveTeam): TeamPreviewPokemon[] {
  const preview: TeamPreviewPokemon[] = [];

  team.members.forEach((member, index) => {
    if (!member) return;
    preview.push({
      slot: index + 1,
      pokemonId: member.pokemonId,
      speciesName: member.speciesName,
      spriteUrl: getOfficialSpriteUrl(member.pokemonId),
    });
  });

  return preview;
}

export function cloneRegulationSnapshot(regulation: Regulation): Regulation {
  const { sourceTournamentId: _sourceTournamentId, appliedTournamentVotes: _appliedTournamentVotes, ...snapshot } = regulation;
  const excludedTags = sanitizeRegulationExclusionTags(regulation.excludedTags);
  return {
    ...snapshot,
    ...(Array.isArray(regulation.allowedMechanics)
      ? { allowedMechanics: [...regulation.allowedMechanics] }
      : {}),
    ...(excludedTags.length > 0 ? { excludedTags } : { excludedTags: [] }),
    allowedPokemonIds: Array.isArray(regulation.allowedPokemonIds)
      ? [...regulation.allowedPokemonIds]
      : [],
    bannedPokemonIds: Array.isArray(regulation.bannedPokemonIds)
      ? [...regulation.bannedPokemonIds]
      : [],
  };
}

export function cloneTeamSnapshot(team: CompetitiveTeam): CompetitiveTeam {
  return {
    ...team,
    members: team.members.map((member) =>
      member
        ? {
            ...member,
            evs: { ...member.evs },
            ivs: { ...member.ivs },
            moves: [...member.moves],
          }
        : null
    ),
  };
}
