import type { Tournament } from '../src/domain/models/tournament';

export interface ServerTournamentModeResult {
  ok: boolean;
  status?: number;
  error?: string;
  tournament?: Tournament;
}

export function startTournamentSnakeDraft(
  tournament: Tournament,
  organizerUserId: string,
  eligiblePokemonIds: number[]
): ServerTournamentModeResult;

export function resolveTournamentDraftPick(
  tournament: Tournament,
  userId: string,
  pokemonId: number
): ServerTournamentModeResult;

export function startTournamentPokemonAuction(
  tournament: Tournament,
  organizerUserId: string,
  eligiblePokemonIds: number[]
): ServerTournamentModeResult;

export function nominateTournamentAuctionPokemon(
  tournament: Tournament,
  userId: string,
  pokemonId: number,
  openingBid: number
): ServerTournamentModeResult;

export function submitTournamentAuctionBid(
  tournament: Tournament,
  userId: string,
  amount: number
): ServerTournamentModeResult;

export function resolveTournamentAuctionLot(
  tournament: Tournament
): ServerTournamentModeResult;

export function submitTournamentAuctionLineup(
  tournament: Tournament,
  userId: string,
  matchId: string,
  selectedPokemonIds: number[],
  activePokemonIds: number[]
): ServerTournamentModeResult;
