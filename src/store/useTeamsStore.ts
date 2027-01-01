import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CompetitiveTeam, TeamMember } from '../domain/models/team';
import { Regulation, StatTrainingSystem } from '../domain/models/regulation';
import { enforceMegaStoneOnMember } from '../domain/constants/megaStones';
import {
  convertTeamMemberStatSystem,
  resolveStatSystem,
} from '../domain/calculators/statCalculator';
import { useAuthStore } from './useAuthStore';
import {
  loadLocalTeamsBackup,
  resolveLocalCacheOwnerUserId,
  saveLocalTeamsBackup,
  shouldUseLocalBrowserCache,
} from '../services/storage/localBrowserCache';

export interface StatSystemConversionSummary {
  changed: boolean;
  previousSystem: StatTrainingSystem;
  nextSystem: StatTrainingSystem;
  convertedCount: number;
  hadCustomIvsCount: number;
  trimmedEvsTotal: number;
}

interface TeamsState {
  teams: CompetitiveTeam[];
  activeTeamId: string | null;
  claimLegacyTeams: (userId: string) => void;
  createTeam: (
    name: string,
    regulationId: string,
    statSystem?: StatTrainingSystem
  ) => CompetitiveTeam;
  updateTeamMeta: (
    id: string,
    patch: { name?: string; regulationId?: string; statSystem?: StatTrainingSystem }
  ) => void;
  setTeamStatSystem: (
    teamId: string,
    nextOverride: StatTrainingSystem | undefined,
    regulation?: Regulation | null
  ) => StatSystemConversionSummary;
  changeTeamRegulation: (
    teamId: string,
    nextRegulation: Regulation,
    prevRegulation?: Regulation | null
  ) => StatSystemConversionSummary;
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

      createTeam: (name, regulationId, statSystem) => {
        const { dbAvailable, session } = useAuthStore.getState();
        const currentUserId = resolveLocalCacheOwnerUserId({ dbAvailable, session });
        const newTeam: CompetitiveTeam = {
          id: crypto.randomUUID(),
          ownerUserId: currentUserId,
          name,
          regulationId,
          ...(statSystem ? { statSystem } : {}),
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

      setTeamStatSystem: (teamId, nextOverride, regulation) => {
        const currentTeam = get().teams.find((t) => t.id === teamId);
        const fallbackSystem = regulation?.statSystem ?? 'ev';
        if (!currentTeam) {
          return {
            changed: false,
            previousSystem: fallbackSystem,
            nextSystem: nextOverride ?? fallbackSystem,
            convertedCount: 0,
            hadCustomIvsCount: 0,
            trimmedEvsTotal: 0,
          };
        }

        const previousSystem = resolveStatSystem(currentTeam, regulation);
        const nextSystem = nextOverride ?? fallbackSystem;
        let convertedCount = 0;
        let hadCustomIvsCount = 0;
        let trimmedEvsTotal = 0;

        const nextMembers = currentTeam.members.map((member) => {
          if (!member) return null;
          const res = convertTeamMemberStatSystem(member, previousSystem, nextSystem);
          if (previousSystem !== nextSystem) {
            convertedCount += 1;
          }
          if (res.hadCustomIvs) {
            hadCustomIvsCount += 1;
          }
          trimmedEvsTotal += res.trimmedEvs;
          return res.member;
        });

        set((state) => {
          const nextTeams = state.teams.map((t) => {
            if (t.id !== teamId) return t;
            const updated: CompetitiveTeam = {
              ...t,
              members: nextMembers,
              updatedAt: new Date().toISOString(),
            };
            if (nextOverride) {
              updated.statSystem = nextOverride;
            } else {
              delete updated.statSystem;
            }
            return updated;
          });
          mirrorTeamsToLocalBackup(nextTeams, state.activeTeamId);
          return { teams: nextTeams };
        });

        return {
          changed:
            previousSystem !== nextSystem || currentTeam.statSystem !== nextOverride,
          previousSystem,
          nextSystem,
          convertedCount,
          hadCustomIvsCount,
          trimmedEvsTotal,
        };
      },

      changeTeamRegulation: (teamId, nextRegulation, prevRegulation) => {
        const currentTeam = get().teams.find((t) => t.id === teamId);
        const previousSystem = resolveStatSystem(currentTeam, prevRegulation);
        const nextSystem = resolveStatSystem(currentTeam, nextRegulation);

        if (!currentTeam) {
          return {
            changed: false,
            previousSystem,
            nextSystem,
            convertedCount: 0,
            hadCustomIvsCount: 0,
            trimmedEvsTotal: 0,
          };
        }

        let convertedCount = 0;
        let hadCustomIvsCount = 0;
        let trimmedEvsTotal = 0;

        const nextMembers =
          previousSystem === nextSystem
            ? currentTeam.members
            : currentTeam.members.map((member) => {
                if (!member) return null;
                const res = convertTeamMemberStatSystem(member, previousSystem, nextSystem);
                convertedCount += 1;
                if (res.hadCustomIvs) hadCustomIvsCount += 1;
                trimmedEvsTotal += res.trimmedEvs;
                return res.member;
              });

        set((state) => {
          const nextTeams = state.teams.map((t) =>
            t.id === teamId
              ? {
                  ...t,
                  regulationId: nextRegulation.id,
                  members: nextMembers,
                  updatedAt: new Date().toISOString(),
                }
              : t
          );
          mirrorTeamsToLocalBackup(nextTeams, state.activeTeamId);
          return { teams: nextTeams };
        });

        return {
          changed: previousSystem !== nextSystem,
          previousSystem,
          nextSystem,
          convertedCount,
          hadCustomIvsCount,
          trimmedEvsTotal,
        };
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
