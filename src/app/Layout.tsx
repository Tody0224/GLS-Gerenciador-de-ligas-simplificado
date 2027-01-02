import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  UserCircle2,
  LogIn,
  LogOut,
  KeyRound,
  Sparkles,
  Swords,
  Bug,
} from 'lucide-react';
import { useRegulationsStore } from '../store/useRegulationsStore';
import { useTeamsStore } from '../store/useTeamsStore';
import { useAuthStore } from '../store/useAuthStore';
import { useSocialStore } from '../store/useSocialStore';
import { useTournamentsStore } from '../store/useTournamentsStore';
import { useFriendlyBattlesStore } from '../store/useFriendlyBattlesStore';
import { useToastStore } from '../store/useToastStore';
import { ChangePasswordModal } from '../features/auth/ChangePasswordModal';
import { FriendlyBattleOverlay } from '../features/social/components/FriendlyBattleOverlay';
import { AsyncStateNotice } from '../components/feedback/AsyncStateNotice';
import { startAccountSync, useAccountSyncStatus } from '../services/storage/accountSync';
import { filterVisibleRegulationsForSession } from '../services/storage/localBrowserCache';
import {
  isAuthenticatedAccount,
  shouldRunCloudSync,
  shouldShowLoginControls,
} from '../domain/authAccess';
import {
  GlsBrandMark,
  GlsGlyphPokedex,
  GlsGlyphRegulations,
  GlsGlyphSocial,
  GlsGlyphTeams,
  GlsGlyphTournaments,
} from '../components/gls';

export const Layout: React.FC = () => {
  const {
    session,
    dbAvailable,
    dbStatusChecked,
    logout,
    syncUsersFromStorage,
    sendPresenceHeartbeat,
  } = useAuthStore();
  const { regulations, activeRegulationId, claimLegacyRegulations, syncTournamentRegulation } = useRegulationsStore();
  const { claimLegacyTeams } = useTeamsStore();
  const { friendships, messages, initSocialForUser } = useSocialStore();
  const {
    syncTournamentsFromServer,
    tournaments,
    syncError,
  } = useTournamentsStore();
  const friendlyInvites = useFriendlyBattlesStore((s) => s.invites);
  const pushToast = useToastStore((s) => s.pushToast);
  const accountSyncError = useAccountSyncStatus((s) => s.error);
  const accountHasLoaded = useAccountSyncStatus((s) => s.hasLoaded);
  const navigate = useNavigate();
  const location = useLocation();
  const { pathname } = location;
  const isTeamBuilder = pathname === '/team-builder';
  const isTournaments = pathname === '/campeonatos' || pathname.startsWith('/campeonatos/');
  const isPve = pathname === '/pve' || pathname.startsWith('/pve/');
  const isSocialOrTournaments = pathname.startsWith('/amigos') || isTournaments;

  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  const canSyncCloud = shouldRunCloudSync({ dbAvailable, session });
  const isRealAccount = isAuthenticatedAccount(session);
  const showLoginButton =
    dbStatusChecked && shouldShowLoginControls({ dbAvailable, session });

  useEffect(() => {
    if (!canSyncCloud || !session?.userId) return;

    claimLegacyRegulations(session.userId);
    claimLegacyTeams(session.userId);
    const stopAccountSync = startAccountSync(session.userId, session.token);
    void sendPresenceHeartbeat();
    void initSocialForUser(session.userId);
    void syncUsersFromStorage();
    void syncTournamentsFromServer();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void sendPresenceHeartbeat();
        void syncUsersFromStorage();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const pollIntervalMs = isSocialOrTournaments ? 15000 : 25000;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void sendPresenceHeartbeat();
        void initSocialForUser(session.userId);
        void syncUsersFromStorage();
        void syncTournamentsFromServer();
      }
    }, pollIntervalMs);

    return () => {
      stopAccountSync();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(interval);
    };
  }, [
    canSyncCloud,
    isSocialOrTournaments,
    session?.userId,
    session?.token,
    claimLegacyRegulations,
    claimLegacyTeams,
    initSocialForUser,
    syncUsersFromStorage,
    sendPresenceHeartbeat,
    syncTournamentsFromServer,
  ]);

  useEffect(() => {
    if (!canSyncCloud || !session?.userId) return;
    for (const tournament of tournaments) {
      syncTournamentRegulation(tournament, session.userId, accountHasLoaded);
    }
  }, [canSyncCloud, session?.userId, regulations, tournaments, syncTournamentRegulation, accountHasLoaded]);

  const socialBadgeCount = useMemo(() => {
    if (!canSyncCloud || !session?.userId) return 0;
    const unreadMessages = messages.filter(
      (m) => m.recipientId === session.userId && !m.readAt
    ).length;
    const pendingRequests = friendships.filter(
      (f) => f.status === 'pending' && f.addresseeId === session.userId
    ).length;
    const pendingFriendlyInvites = friendlyInvites.filter(
      (inv) => inv.status === 'pending' && inv.targetId === session.userId
    ).length;
    return unreadMessages + pendingRequests + pendingFriendlyInvites;
  }, [canSyncCloud, session?.userId, messages, friendships, friendlyInvites]);

  const userRegulations = filterVisibleRegulationsForSession(regulations, {
    dbAvailable,
    session,
  });
  const activeRegulation =
    userRegulations.find((r) => r.id === activeRegulationId) ?? userRegulations[0];

  const handleLogout = () => {
    logout();
    pushToast({
      variant: 'info',
      title: 'Sessão encerrada',
      description: 'Você saiu da sua conta com segurança.',
    });
    navigate('/', { replace: true });
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `relative flex items-center gap-1.5 xl:gap-2 px-2 xl:px-3 py-2 rounded-sm text-xs xl:text-[13px] font-medium tracking-wide border transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-[#1A2029] text-[#F0F2F5] border-[#38C8E8]/60 shadow-[inset_0_-2px_0_#38C8E8]'
        : 'border-transparent text-[#8793A1] hover:bg-[#1A2029]/60 hover:text-[#F0F2F5] hover:border-[#28313C]'
    }`;

  const mobileLinkClass = ({ isActive }: { isActive: boolean }) =>
    `relative flex min-w-0 flex-1 flex-col items-center gap-1 rounded-sm px-1 py-2 text-[10px] font-medium transition-colors border-t-2 ${
      isActive
        ? 'border-[#38C8E8] bg-[#1A2029]/70 text-[#F0F2F5]'
        : 'border-transparent text-[#8793A1] hover:text-[#F0F2F5]'
    }`;

  return (
    <div className="h-screen overflow-hidden flex flex-col bg-[#080A0E] text-[#F0F2F5]">
      <header className="relative shrink-0 z-30 border-b border-[#28313C] bg-[#11151B]/95 backdrop-blur-md">
        <span className="block h-[2px] w-full gls-rainbow-line opacity-85" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="shrink-0">
            <NavLink
              to="/regulacoes"
              aria-label="Ir para a página inicial"
              className="flex items-center rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38C8E8] group"
            >
              <GlsBrandMark size="sm" showText subtitle="Gerenciador de Ligas Simplificado" />
            </NavLink>
          </div>

          <nav
            className="hidden lg:flex items-center gap-0.5 xl:gap-1 shrink-0"
            aria-label="Navegação principal"
          >
            <NavLink to="/regulacoes" className={linkClass}>
              {({ isActive }) => (
                <>
                  <GlsGlyphRegulations
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#38C8E8]' : ''}`}
                  />
                  <span>Regulações</span>
                </>
              )}
            </NavLink>
            <NavLink to="/campeonatos" className={linkClass}>
              {({ isActive }) => (
                <>
                  <GlsGlyphTournaments
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#38C8E8]' : ''}`}
                  />
                  <span>Campeonatos</span>
                </>
              )}
            </NavLink>
            <NavLink to="/team-builder" className={linkClass}>
              {({ isActive }) => (
                <>
                  <GlsGlyphTeams
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#38C8E8]' : ''}`}
                  />
                  <span>Equipes</span>
                </>
              )}
            </NavLink>
            <NavLink to="/pve" className={linkClass}>
              {({ isActive }) => (
                <>
                  <Swords
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#38C8E8]' : ''}`}
                  />
                  <span>PvE</span>
                </>
              )}
            </NavLink>
            <NavLink to="/pokedex" className={linkClass}>
              {({ isActive }) => (
                <>
                  <GlsGlyphPokedex
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#38C8E8]' : ''}`}
                  />
                  <span>Pokédex</span>
                </>
              )}
            </NavLink>
            <NavLink to="/amigos" className={linkClass}>
              {({ isActive }) => (
                <>
                  <GlsGlyphSocial
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#38C8E8]' : ''}`}
                  />
                  <span>Amigos</span>
                  {socialBadgeCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-sm bg-rose-500/90 text-white font-mono text-[10px] font-bold leading-4 tabular-nums">
                      {socialBadgeCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
            <NavLink to="/bugs" className={linkClass}>
              {({ isActive }) => (
                <>
                  <Bug className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#38C8E8]' : ''}`} />
                  <span>Bugs</span>
                </>
              )}
            </NavLink>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {activeRegulation && (
              <div className="hidden xl:flex items-center text-xs bg-[#080A0E] border border-[#28313C] px-3 py-1.5 rounded-sm max-w-[165px] 2xl:max-w-[220px] truncate">
                <span className="font-mono text-[11px] font-medium text-[#F0F2F5] truncate">
                  {activeRegulation.name}
                </span>
              </div>
            )}

            {isRealAccount && session ? (
              <div className="flex items-center gap-1 bg-[#080A0E] border border-[#28313C] pl-2.5 pr-1.5 py-1 rounded-sm">
                <UserCircle2 className="w-4 h-4 text-[#38C8E8] shrink-0" />
                <span className="font-mono text-xs font-medium text-[#F0F2F5] max-w-[76px] xl:max-w-[100px] truncate">
                  {session.username}
                </span>

                <NavLink
                  to="/sobre"
                  title="Apresentação da plataforma"
                  className="p-1.5 rounded-sm text-[#8793A1] hover:text-[#38C8E8] hover:bg-[#1A2029] transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                </NavLink>

                {dbAvailable && (
                  <button
                    type="button"
                    onClick={() => setIsPasswordModalOpen(true)}
                    title="Alterar senha"
                    className="p-1.5 rounded-sm text-[#8793A1] hover:text-[#F0F2F5] hover:bg-[#1A2029] transition-colors"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sair da conta"
                  aria-label="Sair da conta"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-sm bg-[#1A2029] hover:bg-rose-950 border border-[#28313C] hover:border-rose-700/70 text-xs font-medium text-[#F0F2F5] hover:text-rose-200 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Sair</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1 bg-[#080A0E] border border-[#28313C] pl-2.5 pr-1.5 py-1 rounded-sm">
                <UserCircle2 className="w-4 h-4 text-[#8793A1] shrink-0" />
                <span className="font-mono text-xs font-medium text-[#C3CCD6] max-w-[84px] xl:max-w-[110px] truncate">
                  Convidado
                </span>

                <NavLink
                  to="/sobre"
                  title="Apresentação da plataforma"
                  className="p-1.5 rounded-sm text-[#8793A1] hover:text-[#38C8E8] hover:bg-[#1A2029] transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                </NavLink>

                {showLoginButton && (
                  <button
                    type="button"
                    onClick={() => navigate('/login', { state: { from: location } })}
                    title="Entrar na conta"
                    aria-label="Entrar na conta"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-[#38C8E8] hover:bg-[#5cd4ef] text-xs font-semibold text-[#080A0E] transition-colors cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Entrar</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main
        className={`flex-1 min-h-0 w-full mx-auto flex flex-col overflow-hidden ${
          isPve
            ? ''
            : isTeamBuilder || isTournaments
              ? 'pt-3 pb-20 lg:pb-3'
              : 'max-w-7xl px-4 sm:px-6 pt-3 pb-20 lg:pb-3'
        }`}
      >
        <Outlet />
      </main>

      <nav
        aria-label="Navegação principal mobile"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-1 border-t border-[#28313C] bg-[#11151B]/95 px-2 pb-[max(0.45rem,env(safe-area-inset-bottom))] pt-1 shadow-2xl backdrop-blur-md lg:hidden"
      >
        <NavLink to="/regulacoes" className={mobileLinkClass}>
          <GlsGlyphRegulations className="h-5 w-5" />
          <span>Regras</span>
        </NavLink>
        <NavLink to="/campeonatos" className={mobileLinkClass}>
          <GlsGlyphTournaments className="h-5 w-5" />
          <span>Torneios</span>
        </NavLink>
        <NavLink to="/team-builder" className={mobileLinkClass}>
          <GlsGlyphTeams className="h-5 w-5" />
          <span>Equipes</span>
        </NavLink>
        <NavLink to="/pve" className={mobileLinkClass}>
          <Swords className="h-5 w-5" />
          <span>PvE</span>
        </NavLink>
        <NavLink to="/pokedex" className={mobileLinkClass}>
          <GlsGlyphPokedex className="h-5 w-5" />
          <span>Pokédex</span>
        </NavLink>
        <NavLink to="/amigos" className={mobileLinkClass}>
          <GlsGlyphSocial className="h-5 w-5" />
          <span>Amigos</span>
          {socialBadgeCount > 0 && (
            <span className="absolute right-2 top-1 min-w-4 rounded-sm bg-rose-500 px-1 text-center font-mono text-[9px] font-bold leading-4 text-white">
              {socialBadgeCount}
            </span>
          )}
        </NavLink>
        <NavLink to="/bugs" className={mobileLinkClass}>
          <Bug className="h-5 w-5" />
          <span>Bugs</span>
        </NavLink>
      </nav>

      {canSyncCloud && (accountSyncError || syncError) && (
        <div className="fixed bottom-32 right-4 z-40 flex max-w-sm flex-col gap-2 shadow-2xl sm:bottom-14">
          {accountSyncError && <AsyncStateNotice state="error" message={accountSyncError} />}
          {syncError && (
            <AsyncStateNotice
              state="error"
              message={syncError}
              onRetry={syncTournamentsFromServer}
            />
          )}
        </div>
      )}

      {isRealAccount && dbAvailable && (
        <ChangePasswordModal
          isOpen={isPasswordModalOpen}
          onClose={() => setIsPasswordModalOpen(false)}
        />
      )}

      {canSyncCloud && <FriendlyBattleOverlay />}
    </div>
  );
};
