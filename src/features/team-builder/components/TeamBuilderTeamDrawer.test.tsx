import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TeamBuilderTeamDrawer } from './TeamBuilderTeamDrawer';
import { CompetitiveTeam } from '../../../domain/models/team';

const mockTeam: CompetitiveTeam = {
  id: 'team-1',
  name: 'Time Teste',
  regulationId: 'reg-1',
  statSystem: 'ev',
  updatedAt: '2027-01-01T00:00:00.000Z',
  members: [
    {
      slot: 1,
      pokemonId: 25,
      speciesName: 'pikachu',
      level: 50,
      heldItem: 'light-ball',
      ability: 'static',
      isHiddenAbility: false,
      nature: 'Timid',
      evs: { hp: 4, attack: 0, defense: 0, specialAttack: 252, specialDefense: 0, speed: 252 },
      ivs: { hp: 31, attack: 31, defense: 31, specialAttack: 31, specialDefense: 31, speed: 31 },
      moves: ['thunderbolt', 'protect', null, null],
    },
    null,
    null,
    null,
    null,
    null,
  ],
};

describe('TeamBuilderTeamDrawer', () => {
  it('renders all 6 slots and supports visible/swap banner states', () => {
    const queryClient = new QueryClient();
    const markup = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <TeamBuilderTeamDrawer
          team={mockTeam}
          activeSlot={0}
          regulation={null}
          statSystem="ev"
          detailsById={{}}
          visible
          isOpen
          onToggleOpen={() => {}}
          onSelectSlot={() => {}}
          onSwapSlots={() => {}}
          onReorderMoves={() => {}}
          selectedCatalogPokemon={{ pokemonId: 149, speciesName: 'dragonite' }}
          onCancelCatalogSelection={() => {}}
          onPlaceCatalogPokemonInSlot={() => {}}
        />
      </QueryClientProvider>
    );

    expect(markup).toContain('data-visible="true"');
    expect(markup).toContain('data-testid="team-builder-drawer-swap-banner"');
    expect(markup).toContain('Dragonite');
    expect(markup).toContain('Trocar #1 (Pikachu)');
    expect(markup).toContain('data-testid="team-builder-drawer-member-0"');
    expect(markup).toContain('data-testid="team-builder-drawer-member-5"');
    expect(markup).toContain('Slot vazio');
    expect(markup).toContain('Colocar');
  });

  it('marks drawer hidden when visible=false', () => {
    const queryClient = new QueryClient();
    const markup = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <TeamBuilderTeamDrawer
          team={mockTeam}
          activeSlot={0}
          regulation={null}
          statSystem="ev"
          detailsById={{}}
          visible={false}
          isOpen={false}
          onToggleOpen={() => {}}
          onSelectSlot={() => {}}
          onSwapSlots={() => {}}
          onReorderMoves={() => {}}
        />
      </QueryClientProvider>
    );

    expect(markup).toContain('data-visible="false"');
    expect(markup).toContain('aria-hidden="true"');
  });
});
