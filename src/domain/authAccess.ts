import { AuthSession } from './models/auth';

export type FeatureAccessDecision = 'allow' | 'prompt-login' | 'unavailable';

export function isAuthenticatedAccount(session: AuthSession | null | undefined): boolean {
  return Boolean(session && !session.isGuest);
}

export function resolveFeatureAccess(params: {
  dbAvailable: boolean;
  session: AuthSession | null | undefined;
  requiresDb: boolean;
}): FeatureAccessDecision {
  if (!params.requiresDb) {
    return 'allow';
  }
  if (!params.dbAvailable) {
    return 'unavailable';
  }
  if (isAuthenticatedAccount(params.session)) {
    return 'allow';
  }
  return 'prompt-login';
}

export function shouldShowLoginControls(params: {
  dbAvailable: boolean;
  session: AuthSession | null | undefined;
}): boolean {
  if (!params.dbAvailable) return false;
  return !isAuthenticatedAccount(params.session);
}

export function shouldRunCloudSync(params: {
  dbAvailable: boolean;
  session: AuthSession | null | undefined;
}): boolean {
  return Boolean(
    params.dbAvailable &&
      isAuthenticatedAccount(params.session) &&
      params.session?.userId &&
      params.session?.token
  );
}

const DB_REQUIRED_PREFIXES = ['/campeonatos', '/amigos'];

export function isDatabaseRequiredPath(pathname: string): boolean {
  return DB_REQUIRED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function resolveGuestDestination(requestedPathname?: string | null): string {
  if (!requestedPathname || requestedPathname === '/' || requestedPathname === '/login') {
    return '/regulacoes';
  }
  if (isDatabaseRequiredPath(requestedPathname)) {
    return '/regulacoes';
  }
  return requestedPathname;
}
