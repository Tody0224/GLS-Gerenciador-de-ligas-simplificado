import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CompetitiveTeam, TeamMember } from '../domain/models/team';
import { enforceMegaStoneOnMember } from '../domain/constants/megaStones';
import { useAuthStore } from './useAuthStore';
import {
  loadLocalTeamsBackup,
  resolveLocalCacheOwnerUserId,
  saveLocalTeamsBackup,
  shouldUseLocalBrowserCache,
} from '../services/storage/localBrowserCache';

interface TeamsState {
  teams: CompetitiveTeam[];
  activeTeamId: string | null;
  claimLegacyTeams: (userId: string) => void;
  createTeam: (name: string, regulationId: string) => CompetitiveTeam;
  updateTeamMeta: (id: string, patch: { name?: string; regulationId?: string }) => void;
  duplicateTeam: (id: string) => CompetitiveTeam | null;
  deleteTeam: (id: string) => void;
  setActiveTeamId: (id: string | null) => void;
  setTeamSlotMember: (teamId: string, slotIndex: number, member: TeamMember | null) => void;
  replaceTeamMembers: (teamId: string, members: (TeamMember | null)[]) => void;
  updateTeamSlotMember: (
    teamId: string,
    slotIndex: number,
    patch: Partial<TeamMember>
  ) => void;
}

function mirrorTeamsToLocalBackup(teams: CompetitiveTeam[], activeTeamId: string | null): void {
  const { dbAvailable, session } = useAuthStore.getState();
  if (shouldUseLocalBrowserCache({ dbAvailable, session })) {
    saveLocalTeamsBackup(teams, activeTeamId);
  }
}

export const useTeamsStore = create<TeamsState>()(
  persist(
    (set, get) => ({
      teams: [],
      activeTeamId: null,

      claimLegacyTeams: (userId) => {
        set((state) => {
          const hasLegacy = state.teams.some((t) => !t.ownerUserId);
          if (!hasLegacy) return state;
          return {
            teams: state.teams.map((t) => (t.ownerUserId ? t : { ...t, ownerUserId: userId })),
          };
        });
      },

      createTeam: (name, regulationId) => {
        const { dbAvailable, session } = useAuthStore.getState();
        const currentUserId = resolveLocalCacheOwnerUserId({ dbAvailable, session });
        const newTeam: CompetitiveTeam = {
          id: crypto.randomUUID(),
          ownerUserId: currentUserId,
          name,
          regulationId,
          members: [null, null, null, null, null, null],
          updatedAt: new Date().toISOString(),
        };
        set((state) => {
          const nextTeams = [newTeam, ...state.teams];
          mirrorTeamsToLocalBackup(nextTeams, newTeam.id);
          return {
            teams: nextTeams,
            activeTeamId: newTeam.id,
          };
        });
        return newTeam;
      },

      updateTeamMeta: (id, patch) => {
        set((state) => {
          const nextTeams = state.teams.map((t) =>
            t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t
          );
          mirrorTeamsToLocalBackup(nextTeams, state.activeTeamId);
          return { teams: nextTeams };
        });
      },

      duplicateTeam: (id) => {
        const source = get().teams.find((t) => t.id === id);
        if (!source) return null;
        const { dbAvailable, session } = useAuthStore.getState();
        const localMode = shouldUseLocalBrowserCache({ dbAvailable, session });
        const currentUserId = localMode
          ? undefined
          : (resolveLocalCacheOwnerUserId({ dbAvailable, session }) ?? source.ownerUserId);
        const copy: CompetitiveTeam = {
          ...source,
          ownerUserId: currentUserId,
          id: crypto.randomUUID(),
          name: `${source.name} (Cópia)`,
          members: source.members.map((m) =>
            m
              ? {
                  ...m,
                  evs: { ...m.evs },
                  ivs: { ...m.ivs },
                  moves: [...m.moves],
                }
              : null
          ),
          updatedAt: new Date().toISOString(),
        };
        set((state) => {
          const nextTeams = [copy, ...state.teams];
          mirrorTeamsToLocalBackup(nextTeams, copy.id);
          return {
            teams: nextTeams,
            activeTeamId: copy.id,
          };
        });
        return copy;
      },

      deleteTeam: (id) => {
        set((state) => {
          const remaining = state.teams.filter((t) => t.id !== id);
          const nextActiveId =
            state.activeTeamId === id ? (remaining[0]?.id ?? null) : state.activeTeamId;
          mirrorTeamsToLocalBackup(remaining, nextActiveId);
          return {
            teams: remaining,
            activeTeamId: nextActiveId,
          };
        });
      },

      setActiveTeamId: (id) =>
        set((state) => {
          mirrorTeamsToLocalBackup(state.teams, id);
          return { activeTeamId: id };
        }),

      setTeamSlotMember: (teamId, slotIndex, member) => {
        set((state) => {
          const nextTeams = state.teams.map((team) => {
            if (team.id !== teamId) return team;
            const nextMembers = [...team.members];
            nextMembers[slotIndex] = member
              ? enforceMegaStoneOnMember({ ...member, slot: slotIndex + 1 })
              : null;
            return {
              ...team,
              members: nextMembers,
              updatedAt: new Date().toISOString(),
            };
          });
          mirrorTeamsToLocalBackup(nextTeams, state.activeTeamId);
          return { teams: nextTeams };
        });
      },

      replaceTeamMembers: (teamId, members) => {
        set((state) => {
          const nextTeams = state.teams.map((team) => {
            if (team.id !== teamId) return team;
            const normalizedMembers: (TeamMember | null)[] = Array.from(
              { length: 6 },
              (_, idx) => {
                const candidate = members[idx] ?? null;
                return candidate
                  ? enforceMegaStoneOnMember({ ...candidate, slot: idx + 1 })
                  : null;
              }
            );
            return {
              ...team,
              members: normalizedMembers,
              updatedAt: new Date().toISOString(),
            };
          });
          mirrorTeamsToLocalBackup(nextTeams, state.activeTeamId);
          return { teams: nextTeams };
        });
      },

      updateTeamSlotMember: (teamId, slotIndex, patch) => {
        set((state) => {
          const nextTeams = state.teams.map((team) => {
            if (team.id !== teamId) return team;
            const current = team.members[slotIndex];
            if (!current) return team;
            const nextMembers = [...team.members];
            nextMembers[slotIndex] = enforceMegaStoneOnMember({ ...current, ...patch });
            return {
              ...team,
              members: nextMembers,
              updatedAt: new Date().toISOString(),
            };
          });
          mirrorTeamsToLocalBackup(nextTeams, state.activeTeamId);
          return { teams: nextTeams };
        });
      },
    }),
    {
      name: 'poke-builder-teams-v2',
      onRehydrateStorage: () => (state) => {
        if (!state || state.teams.length > 0) return;
        const backup = loadLocalTeamsBackup();
        if (backup && backup.teams.length > 0) {
          useTeamsStore.setState({
            teams: backup.teams,
            activeTeamId: state.activeTeamId ?? backup.activeTeamId ?? backup.teams[0]?.id ?? null,
          });
        }
      },
    }
  )
);
