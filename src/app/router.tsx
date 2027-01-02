import React, { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './Layout';
import { ProtectedRoute } from '../features/auth/ProtectedRoute';
import { useAuthStore } from '../store/useAuthStore';
import { ToastContainer } from '../components/feedback/ToastContainer';
import { LoadingSkeleton } from '../components/feedback/LoadingSkeleton';
import { DatabaseFeatureGate } from '../components/feedback/DatabaseFeatureGate';

const LandingPage = lazy(() =>
  import('../features/landing/LandingPage').then(({ LandingPage }) => ({ default: LandingPage }))
);
const LoginPage = lazy(() =>
  import('../features/auth/LoginPage').then(({ LoginPage }) => ({ default: LoginPage }))
);
const PokedexPage = lazy(() =>
  import('../features/pokedex/PokedexPage').then(({ PokedexPage }) => ({ default: PokedexPage }))
);
const RegulationsPage = lazy(() =>
  import('../features/regulations/RegulationsPage').then(({ RegulationsPage }) => ({
    default: RegulationsPage,
  }))
);
const TeamBuilderPage = lazy(() =>
  import('../features/team-builder/TeamBuilderPage').then(({ TeamBuilderPage }) => ({
    default: TeamBuilderPage,
  }))
);
const TournamentsPage = lazy(() =>
  import('../features/tournaments/TournamentsPage').then(({ TournamentsPage }) => ({
    default: TournamentsPage,
  }))
);
const TournamentInvitePage = lazy(() =>
  import('../features/tournaments/TournamentInvitePage').then(({ TournamentInvitePage }) => ({
    default: TournamentInvitePage,
  }))
);
const TournamentDetailPage = lazy(() =>
  import('../features/tournaments/TournamentDetailPage').then(({ TournamentDetailPage }) => ({
    default: TournamentDetailPage,
  }))
);
const AmigosPage = lazy(() =>
  import('../features/social/AmigosPage').then(({ AmigosPage }) => ({ default: AmigosPage }))
);
const PvEPage = lazy(() =>
  import('../features/pve/PvEPage').then(({ PvEPage }) => ({ default: PvEPage }))
);
const BugReportsPage = lazy(() =>
  import('../features/bugs/BugReportsPage').then(({ BugReportsPage }) => ({
    default: BugReportsPage,
  }))
);

const PageSuspense: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Suspense fallback={<LoadingSkeleton variant="page" />}>
    {children}
  </Suspense>
);

export const AppRouter: React.FC = () => {
  const initAuth = useAuthStore((state) => state.initAuth);

  useEffect(() => {
    void initAuth();
  }, [initAuth]);

  return (
    <HashRouter>
      <ToastContainer />
      <Routes>
        <Route
          path="/"
          element={
            <PageSuspense>
              <LandingPage />
            </PageSuspense>
          }
        />
        <Route
          path="/sobre"
          element={
            <PageSuspense>
              <LandingPage allowAuthenticatedView />
            </PageSuspense>
          }
        />
        <Route
          path="/login"
          element={
            <PageSuspense>
              <LoginPage />
            </PageSuspense>
          }
        />
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route
            path="/regulacoes"
            element={
              <PageSuspense>
                <RegulationsPage />
              </PageSuspense>
            }
          />
          <Route
            path="/pokedex"
            element={
              <PageSuspense>
                <PokedexPage />
              </PageSuspense>
            }
          />
          <Route
            path="/team-builder"
            element={
              <PageSuspense>
                <TeamBuilderPage />
              </PageSuspense>
            }
          />
          <Route
            path="/speed-tiers"
            element={<Navigate to="/team-builder" replace />}
          />
          <Route
            path="/campeonatos"
            element={
              <DatabaseFeatureGate
                featureName="Campeonatos"
                description="Organize ligas, participe de Snake Draft ou Leilão e acompanhe chaves e batalhas."
              >
                <PageSuspense>
                  <TournamentsPage />
                </PageSuspense>
              </DatabaseFeatureGate>
            }
          />
          <Route
            path="/campeonatos/convite/:inviteCode"
            element={
              <DatabaseFeatureGate
                featureName="Convite de Campeonato"
                description="Entre na sua conta para aceitar o convite e ingressar no campeonato."
              >
                <PageSuspense>
                  <TournamentInvitePage />
                </PageSuspense>
              </DatabaseFeatureGate>
            }
          />
          <Route
            path="/campeonatos/:tournamentId"
            element={
              <DatabaseFeatureGate
                featureName="Campeonato"
                description="Entre na sua conta para acompanhar rodadas, classificação e partidas deste campeonato."
              >
                <PageSuspense>
                  <TournamentDetailPage />
                </PageSuspense>
              </DatabaseFeatureGate>
            }
          />
          <Route
            path="/pve"
            element={
              <PageSuspense>
                <PvEPage />
              </PageSuspense>
            }
          />
          <Route
            path="/amigos"
            element={
              <DatabaseFeatureGate
                featureName="Amigos"
                description="Conecte-se com outros treinadores, converse no chat e envie desafios de batalha amistosa."
              >
                <PageSuspense>
                  <AmigosPage />
                </PageSuspense>
              </DatabaseFeatureGate>
            }
          />
          <Route
            path="/bugs"
            element={
              <PageSuspense>
                <BugReportsPage />
              </PageSuspense>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
};
