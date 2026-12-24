import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Clock, LogIn, Swords, UserPlus } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { resolveFeatureAccess } from '../../domain/authAccess';
import { LoadingSkeleton } from './LoadingSkeleton';
import { GlsCornerTicks, GlsGlyphTeams } from '../gls';

interface DatabaseFeatureGateProps {
  featureName: string;
  description: string;
  children: React.ReactNode;
}

export const DatabaseFeatureGate: React.FC<DatabaseFeatureGateProps> = ({
  featureName,
  description,
  children,
}) => {
  const session = useAuthStore((s) => s.session);
  const dbAvailable = useAuthStore((s) => s.dbAvailable);
  const dbStatusChecked = useAuthStore((s) => s.dbStatusChecked);
  const location = useLocation();

  if (!dbStatusChecked) {
    return <LoadingSkeleton variant="page" />;
  }

  const decision = resolveFeatureAccess({
    dbAvailable,
    session,
    requiresDb: true,
  });

  if (decision === 'allow') {
    return <>{children}</>;
  }

  if (decision === 'unavailable') {
    return (
      <div className="flex-1 flex items-center justify-center py-8 px-4">
        <div className="relative gls-panel max-w-lg w-full p-6 sm:p-8 text-center">
          <GlsCornerTicks active />
          <div className="space-y-5">
            <div className="mx-auto w-12 h-12 rounded-sm bg-[#080A0E] border border-[#28313C] flex items-center justify-center text-amber-400">
              <Clock className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F0F2F5]">
                {featureName} indisponível no momento
              </h1>
              <p className="text-sm text-[#8793A1] leading-relaxed">
                Este recurso não está disponível no momento. Você pode continuar usando Regulações,
                Pokédex, Equipes e a Arena PvE normalmente.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                to="/pve"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-sm bg-[#38C8E8] hover:bg-[#5cd4ef] text-xs sm:text-sm font-semibold text-[#080A0E] transition-colors"
              >
                <Swords className="w-4 h-4" />
                <span>Ir para Arena PvE</span>
              </Link>
              <Link
                to="/team-builder"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-sm bg-[#080A0E] hover:bg-[#1A2029] border border-[#28313C] hover:border-[#38C8E8]/60 text-xs sm:text-sm font-medium text-[#F0F2F5] transition-colors"
              >
                <GlsGlyphTeams className="w-4 h-4 text-[#38C8E8]" />
                <span>Abrir Equipes</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex items-center justify-center py-8 px-4">
      <div className="relative gls-panel max-w-lg w-full p-6 sm:p-8 text-center">
        <GlsCornerTicks active />
        <div className="space-y-5">
          <div className="mx-auto w-12 h-12 rounded-sm bg-[#080A0E] border border-[#28313C] flex items-center justify-center text-[#38C8E8]">
            <LogIn className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F0F2F5]">
              Entre para acessar {featureName}
            </h1>
            <p className="text-sm text-[#8793A1] leading-relaxed">
              {description}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              to="/login"
              state={{ from: location }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-sm bg-[#38C8E8] hover:bg-[#5cd4ef] text-xs sm:text-sm font-semibold text-[#080A0E] transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>Entrar na Conta</span>
            </Link>
            <Link
              to="/login?mode=register"
              state={{ from: location }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-sm bg-[#080A0E] hover:bg-[#1A2029] border border-[#28313C] hover:border-[#38C8E8]/60 text-xs sm:text-sm font-medium text-[#F0F2F5] transition-colors"
            >
              <UserPlus className="w-4 h-4 text-[#38C8E8]" />
              <span>Criar Conta</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
