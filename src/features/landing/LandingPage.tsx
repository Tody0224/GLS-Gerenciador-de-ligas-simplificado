import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  LogIn,
  Swords,
  UserPlus,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import {
  isAuthenticatedAccount,
  shouldShowLoginControls,
} from '../../domain/authAccess';
import {
  GlsBrandMark,
  GlsCornerTicks,
  GlsGlyphCalculator,
  GlsGlyphRegulations,
  GlsGlyphSpeed,
  GlsGlyphSynergy,
  GlsGlyphTeams,
  GlsGlyphTournaments,
} from '../../components/gls';

interface LandingPageProps {
  allowAuthenticatedView?: boolean;
}

const CORE_MODULES = [
  {
    Glyph: GlsGlyphRegulations,
    category: 'Regras e formatos',
    title: 'Regulações Customizáveis',
    description:
      'Crie formatos VGC, Smogon ou ligas próprias com lista de permitidos, banidos, limite de geração e exportação simples.',
  },
  {
    Glyph: GlsGlyphTeams,
    category: 'PokePaste e OTS',
    title: 'Montagem de Equipes',
    description:
      'Configure EVs, IVs, Nature, itens e golpes com validação automática na regulação e exportação PokePaste ou Open Team Sheet.',
  },
  {
    Glyph: GlsGlyphCalculator,
    category: '16 rolls e KO %',
    title: 'Calculadora de Dano',
    description:
      'Simule dano ofensivo e defensivo direto contra os Pokémon permitidos da sua regulação, com clima, terreno, barreiras e estágios.',
  },
  {
    Glyph: GlsGlyphSpeed,
    category: 'Todos os status',
    title: 'Comparação de Status',
    description:
      'Compare HP, Ataque, Defesa, SpA, SpD e Velocidade reais da sua equipe contra todo o elenco da regulação sob boosts, itens e condições de campo.',
  },
  {
    Glyph: GlsGlyphTournaments,
    category: 'Draft e leilão',
    title: 'Ligas com Snake Draft e Leilão',
    description:
      'Organize temporadas completas com lances por orçamento, draft em serpentina, rodadas suíças e chaveamento Top Cut.',
  },
  {
    Glyph: GlsGlyphSynergy,
    category: 'Sinergia e cobertura',
    title: 'Matriz Defensiva e Ofensiva',
    description:
      'Identifique fraquezas compartilhadas (2x/4x), imunidades da equipe e cobertura super efetiva dos golpes antes de entrar no torneio.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  allowAuthenticatedView = false,
}) => {
  const { session, dbAvailable, dbStatusChecked, enterGuestMode } = useAuthStore();
  const navigate = useNavigate();
  const [isEnteringGuest, setIsEnteringGuest] = useState(false);

  const isRealAccount = isAuthenticatedAccount(session);
  const showLoginControls =
    dbStatusChecked && shouldShowLoginControls({ dbAvailable, session });

  if (isRealAccount && !allowAuthenticatedView) {
    return <Navigate to="/regulacoes" replace />;
  }

  const handleGuestAccess = async () => {
    if (isRealAccount) {
      navigate('/regulacoes');
      return;
    }
    setIsEnteringGuest(true);
    await enterGuestMode();
    setIsEnteringGuest(false);
    navigate('/regulacoes');
  };

  return (
    <div className="min-h-screen bg-[#080A0E] text-[#F0F2F5] flex flex-col arena-grid-bg relative overflow-x-hidden">
      {/* Subtle architectural isometric wireframe backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[680px] opacity-[0.18] bg-no-repeat bg-right-top bg-contain mix-blend-screen"
        style={{
          backgroundImage: "url('/assets/aistudio/image_9047d3c2.png')",
          maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.9) 25%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.9) 25%, transparent 100%)',
        }}
      />

      <header className="sticky top-0 z-30 border-b border-[#28313C] bg-[#080A0E]/92 backdrop-blur-md">
        <span className="block h-[2px] w-full gls-rainbow-line opacity-85" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="group focus-visible:outline-none">
            <GlsBrandMark size="md" showText subtitle="Gerenciador de Ligas Simplificado" />
          </Link>

          <div className="flex items-center gap-2.5">
            {isRealAccount && session ? (
              <Link
                to="/regulacoes"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[#38C8E8] hover:bg-[#5cd4ef] text-xs sm:text-sm font-semibold text-[#080A0E] transition-colors"
              >
                <span>Ir para o Painel ({session.username})</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : showLoginControls ? (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm bg-[#11151B] hover:bg-[#1A2029] border border-[#28313C] hover:border-[#38C8E8]/60 text-xs sm:text-sm font-medium text-[#F0F2F5] transition-colors"
                >
                  <LogIn className="w-4 h-4 text-[#38C8E8]" />
                  <span>Entrar</span>
                </Link>
                <Link
                  to="/login?mode=register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-[#38C8E8] hover:bg-[#5cd4ef] text-xs sm:text-sm font-semibold text-[#080A0E] transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Criar Conta</span>
                </Link>
              </>
            ) : dbStatusChecked ? (
              <button
                type="button"
                onClick={() => void handleGuestAccess()}
                disabled={isEnteringGuest}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[#38C8E8] hover:bg-[#5cd4ef] disabled:opacity-60 text-xs sm:text-sm font-semibold text-[#080A0E] transition-colors cursor-pointer"
              >
                <span>{isEnteringGuest ? 'Abrindo...' : 'Acessar Plataforma'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6 animate-gls-fade">
              <h1 className="font-display text-3xl sm:text-5xl lg:text-[54px] font-bold text-[#F0F2F5] tracking-tight leading-[1.08] [text-wrap:balance]">
                Organize campeonatos e valide equipes{' '}
                <span className="text-[#38C8E8]">sem planilhas manuais.</span>
              </h1>

              <p className="text-sm sm:text-base text-[#8793A1] leading-relaxed max-w-2xl">
                Do <strong className="text-[#F0F2F5] font-medium">construtor de equipes com PokePaste e Open Team Sheet</strong> até{' '}
                <strong className="text-[#F0F2F5] font-medium">Snake Draft, Leilão, Rodadas Suíças, Arena PvE e Calculadora de Dano</strong>{' '}
                integrados à sua regulação.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void handleGuestAccess()}
                  disabled={isEnteringGuest}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-sm bg-[#38C8E8] hover:bg-[#5cd4ef] disabled:opacity-60 text-sm font-semibold text-[#080A0E] transition-colors cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  <span>
                    {isEnteringGuest
                      ? 'Abrindo ambiente...'
                      : isRealAccount
                        ? 'Ir para o Painel'
                        : 'Acessar como Convidado'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {showLoginControls && (
                  <Link
                    to="/login?mode=register"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-sm bg-[#11151B] hover:bg-[#1A2029] border border-[#28313C] hover:border-[#38C8E8]/60 text-sm font-medium text-[#F0F2F5] transition-colors"
                  >
                    <UserPlus className="w-4 h-4 text-[#38C8E8]" />
                    <span>Criar Conta Gratuita</span>
                  </Link>
                )}
              </div>

              <div className="grid grid-cols-3 gap-4 pt-5 border-t border-[#28313C] max-w-xl">
                <div>
                  <div className="font-mono text-xl sm:text-2xl font-bold text-[#F0F2F5] tabular-nums">
                    100%
                  </div>
                  <div className="text-[11px] text-[#8793A1] mt-0.5">
                    Compatível com PokePaste e OTS
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl sm:text-2xl font-bold text-[#38C8E8] tabular-nums">
                    3 modos
                  </div>
                  <div className="text-[11px] text-[#8793A1] mt-0.5">
                    Padrão, Snake Draft e Leilão
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl sm:text-2xl font-bold text-[#F0F2F5] tabular-nums">
                    16 rolls
                  </div>
                  <div className="text-[11px] text-[#8793A1] mt-0.5">
                    Cálculo de dano por regulação
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative gls-panel p-5 space-y-4 shadow-arena-glow">
                <GlsCornerTicks active />
                <div className="flex items-center justify-between border-b border-[#28313C] pb-3">
                  <span className="font-display text-sm font-semibold text-[#F0F2F5]">
                    Preparação e torneios integrados
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div className="gls-card p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-sm bg-[#080A0E] border border-[#28313C] flex items-center justify-center shrink-0">
                        <GlsGlyphTeams className="w-4 h-4 text-[#38C8E8]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#F0F2F5]">
                          Snake Draft e Leilão de Elenco
                        </div>
                        <div className="text-[11px] text-[#8793A1]">
                          Orçamento automático e exclusividade por treinador
                        </div>
                      </div>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  </div>

                  <div className="gls-card p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-sm bg-[#080A0E] border border-[#28313C] flex items-center justify-center shrink-0">
                        <GlsGlyphCalculator className="w-4 h-4 text-[#38C8E8]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#F0F2F5]">
                          Calculadora de Dano na Regulação
                        </div>
                        <div className="text-[11px] text-[#8793A1] font-mono tabular-nums">
                          186–220 PS (92.0% – 108.9%) · 56.3% OHKO
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-rose-300 shrink-0">
                      OHKO
                    </span>
                  </div>

                  <div className="gls-card p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-sm bg-[#080A0E] border border-[#28313C] flex items-center justify-center shrink-0">
                        <GlsGlyphTournaments className="w-4 h-4 text-[#38C8E8]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#F0F2F5]">
                          Rodadas Suíças e Top Cut
                        </div>
                        <div className="text-[11px] text-[#8793A1]">
                          Pareamento, critérios de desempate e revelação de OTS
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#38C8E8] tabular-nums">
                      3-0
                    </span>
                  </div>
                </div>

                <div className="h-[1.5px] w-full gls-rainbow-line opacity-70" />
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20 space-y-8">
          <div className="border-t border-[#28313C] pt-10 max-w-2xl space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F0F2F5]">
              Tudo que jogadores e organizadores precisam
            </h2>
            <p className="text-xs sm:text-sm text-[#8793A1]">
              Cada ferramenta segue a regulação escolhida para evitar equipes ilegais e agilizar a preparação.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {CORE_MODULES.map((mod) => {
              const Glyph = mod.Glyph;
              return (
                <div
                  key={mod.title}
                  className="gls-panel p-5 space-y-3 hover:border-[#38C8E8]/55 transition-colors flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-sm bg-[#080A0E] border border-[#28313C] flex items-center justify-center text-[#38C8E8] shrink-0">
                        <Glyph className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-medium text-[#8793A1]">
                        {mod.category}
                      </span>
                    </div>

                    <h3 className="font-display text-base font-bold text-[#F0F2F5]">
                      {mod.title}
                    </h3>
                    <p className="text-xs text-[#8793A1] leading-relaxed">
                      {mod.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-[#28313C] bg-[#080A0E] py-6 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#8793A1]">
          <div className="flex items-center gap-2.5 font-mono text-[#F0F2F5]">
            <img
              src="/assets/aistudio/Logo_GLS_com_arco_arco-_ris_futurista_1__81374b33.png"
              alt="GLS"
              className="h-6 w-auto object-contain"
            />
            <span className="inline-block w-6 h-[2px] gls-rainbow-line" />
            <span>GLS — Gerenciador de Ligas Simplificado</span>
          </div>
          <p className="text-center sm:text-right">
            Ferramenta independente de gestão de torneios. Pokémon e seus nomes são marcas registradas da Nintendo, Creatures Inc. e GAME FREAK.
          </p>
        </div>
      </footer>
    </div>
  );
};
