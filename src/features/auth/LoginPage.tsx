import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  User,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  ArrowLeft,
  Compass,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useToastStore } from '../../store/useToastStore';
import { GlsBrandMark, GlsCornerTicks } from '../../components/gls';
import { isAuthenticatedAccount, resolveGuestDestination } from '../../domain/authAccess';

type AuthMode = 'login' | 'register';

export const LoginPage: React.FC = () => {
  const {
    session,
    dbAvailable,
    dbStatusChecked,
    login,
    register,
    enterGuestMode,
  } = useAuthStore();
  const pushToast = useToastStore((s) => s.pushToast);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const initialMode: AuthMode =
    searchParams.get('mode') === 'register' ? 'register' : 'login';

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isEnteringGuest, setIsEnteringGuest] = useState(false);

  useEffect(() => {
    const requested = searchParams.get('mode');
    if (requested === 'register' || requested === 'login') {
      setMode(requested);
    }
  }, [searchParams]);

  useEffect(() => {
    if (dbStatusChecked && !dbAvailable) {
      void enterGuestMode();
    }
  }, [dbStatusChecked, dbAvailable, enterGuestMode]);

  const fromLocation = (
    location.state as { from?: { pathname?: string; search?: string } } | null
  )?.from;
  const destination = fromLocation?.pathname
    ? `${fromLocation.pathname}${fromLocation.search ?? ''}`
    : '/regulacoes';

  if (dbStatusChecked && !dbAvailable) {
    return <Navigate to={resolveGuestDestination(fromLocation?.pathname)} replace />;
  }

  if (isAuthenticatedAccount(session)) {
    return <Navigate to={destination} replace />;
  }

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    const result =
      mode === 'login'
        ? await login(username, password, rememberMe)
        : await register(username, password, confirmPassword, rememberMe);

    setIsLoading(false);

    if (!result.ok) {
      setError(result.error ?? 'Não foi possível autenticar.');
      return;
    }

    pushToast({
      variant: 'success',
      title: mode === 'login' ? 'Bem-vindo de volta!' : 'Conta criada com sucesso!',
      description: `Conectado como ${username.trim()}.`,
    });

    navigate(destination, { replace: true });
  };

  const handleGuestAccess = async () => {
    setError('');
    setIsEnteringGuest(true);
    await enterGuestMode();
    setIsEnteringGuest(false);
    navigate(resolveGuestDestination(fromLocation?.pathname), { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#080A0E] text-[#F0F2F5] flex flex-col justify-center items-center px-4 py-10 arena-grid-bg">
      <div className="w-full max-w-md space-y-6 animate-gls-fade">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#8793A1] hover:text-[#F0F2F5] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#38C8E8]" />
            <span>Voltar ao início</span>
          </Link>
        </div>

        <div className="flex flex-col items-center text-center space-y-1.5">
          <GlsBrandMark size="lg" showText={false} />
          <h1 className="sr-only">GLS</h1>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8793A1]">
            Gerenciador de Ligas Simplificado
          </p>
        </div>

        <div className="relative gls-panel shadow-2xl overflow-hidden">
          <GlsCornerTicks active />
          <div className="h-[2px] w-full gls-rainbow-line opacity-85" />
          <div className="grid grid-cols-2 border-b border-[#28313C] bg-[#080A0E]/70">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-3.5 text-xs font-mono font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors border-b-2 ${
                mode === 'login'
                  ? 'bg-[#11151B] text-[#38C8E8] border-[#38C8E8]'
                  : 'border-transparent text-[#8793A1] hover:text-[#F0F2F5]'
              }`}
            >
              <LogIn className="w-4 h-4" />
              <span>Entrar</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-3.5 text-xs font-mono font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors border-b-2 ${
                mode === 'register'
                  ? 'bg-[#11151B] text-[#38C8E8] border-[#38C8E8]'
                  : 'border-transparent text-[#8793A1] hover:text-[#F0F2F5]'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Criar Conta</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div className="p-3 rounded-sm bg-rose-950/70 border border-rose-700/70 text-xs text-rose-200">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="auth-username"
                className="block font-mono text-[11px] font-medium uppercase tracking-wider text-[#8793A1]"
              >
                Nome de Usuário
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#8793A1] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Digite seu nome de usuário"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-sm bg-[#080A0E] border border-[#28313C] text-sm text-[#F0F2F5] placeholder:text-[#8793A1]/60 focus:outline-none focus:border-[#38C8E8]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="auth-password"
                className="block font-mono text-[11px] font-medium uppercase tracking-wider text-[#8793A1]"
              >
                Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8793A1] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite sua senha"
                  className="w-full pl-10 pr-10 py-2.5 rounded-sm bg-[#080A0E] border border-[#28313C] text-sm text-[#F0F2F5] placeholder:text-[#8793A1]/60 focus:outline-none focus:border-[#38C8E8]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Mostrar ou ocultar senha"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8793A1] hover:text-[#F0F2F5]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-confirm-password"
                  className="block font-mono text-[11px] font-medium uppercase tracking-wider text-[#8793A1]"
                >
                  Confirmar Senha
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8793A1] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita sua senha"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-sm bg-[#080A0E] border border-[#28313C] text-sm text-[#F0F2F5] placeholder:text-[#8793A1]/60 focus:outline-none focus:border-[#38C8E8]"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[#8793A1] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded-sm border-[#28313C] bg-[#080A0E] text-[#38C8E8] focus:ring-[#38C8E8]"
                />
                <span>Manter conectado</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isLoading || isEnteringGuest}
              className="w-full py-2.5 px-4 rounded-sm bg-[#38C8E8] hover:bg-[#5cd4ef] disabled:opacity-50 text-sm font-semibold text-[#080A0E] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {mode === 'login' ? (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>{isLoading ? 'Entrando...' : 'Entrar'}</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>{isLoading ? 'Criando conta...' : 'Cadastrar e Entrar'}</span>
                </>
              )}
            </button>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-[#28313C]" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-[#11151B] px-3 font-mono text-[10px] uppercase tracking-widest text-[#8793A1]">
                  ou
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => void handleGuestAccess()}
                disabled={isLoading || isEnteringGuest}
                className="w-full py-2.5 px-4 rounded-sm bg-[#080A0E] hover:bg-[#1A2029] border border-[#28313C] hover:border-[#38C8E8]/60 disabled:opacity-50 text-sm font-medium text-[#F0F2F5] transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Compass className="w-4 h-4 text-[#38C8E8]" />
                <span>{isEnteringGuest ? 'Abrindo modo convidado...' : 'Continuar como Convidado'}</span>
              </button>
              <p className="text-[11px] text-center text-[#8793A1]">
                Use Regulações, Pokédex, Equipes e Arena PvE sem precisar de conta.
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
