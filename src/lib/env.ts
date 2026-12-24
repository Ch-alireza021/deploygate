export type AppEnvironment = 'development' | 'preview' | 'production';

export interface PublicEnvConfig {
  appUrl: string;
  appEnv: AppEnvironment;
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
  defaultLocale: 'en' | 'fa';
}

export interface EnvValidationResult {
  valid: boolean;
  warnings: string[];
  errors: string[];
}

const PRIVILEGED_PATTERNS = [
  'SERVICE_ROLE',
  'PRIVATE_KEY',
  'DATABASE_URL',
  'DB_PASSWORD',
  'AUTH_SECRET',
  'GEMINI_API_KEY',
  'STRIPE_SECRET',
];

const PUBLIC_PREFIXES = ['VITE_', 'NEXT_PUBLIC_'];

/**
 * Checks whether an environment variable key violates client/server isolation
 * (for example, exposing a service role key via VITE_ or NEXT_PUBLIC_).
 */
export function isPublicKeyViolation(key: string): boolean {
  const upper = key.trim().toUpperCase();
  const hasPublicPrefix = PUBLIC_PREFIXES.some((prefix) => upper.startsWith(prefix));
  if (!hasPublicPrefix) return false;
  return PRIVILEGED_PATTERNS.some((pattern) => upper.includes(pattern));
}

/**
 * Reads only client-safe public environment variables injected by Vite at build time.
 * Never reference privileged server-only keys in browser modules.
 */
export function getPublicEnv(): PublicEnvConfig {
  const rawEnv = import.meta.env.VITE_APP_ENV;
  const appEnv: AppEnvironment =
    rawEnv === 'production' || rawEnv === 'preview' ? rawEnv : 'development';

  const defaultLocale = import.meta.env.VITE_DEFAULT_LOCALE === 'fa' ? 'fa' : 'en';

  return {
    appUrl:
      typeof import.meta.env.VITE_APP_URL === 'string' && import.meta.env.VITE_APP_URL.trim()
        ? import.meta.env.VITE_APP_URL.trim()
        : typeof window !== 'undefined'
          ? window.location.origin
          : 'http://localhost:3000',
    appEnv,
    supabaseUrl:
      typeof import.meta.env.VITE_SUPABASE_URL === 'string' && import.meta.env.VITE_SUPABASE_URL.trim()
        ? import.meta.env.VITE_SUPABASE_URL.trim()
        : null,
    supabaseAnonKey:
      typeof import.meta.env.VITE_SUPABASE_ANON_KEY === 'string' && import.meta.env.VITE_SUPABASE_ANON_KEY.trim()
        ? import.meta.env.VITE_SUPABASE_ANON_KEY.trim()
        : null,
    defaultLocale,
  };
}

export function validatePublicEnv(config: PublicEnvConfig = getPublicEnv()): EnvValidationResult {
  const warnings: string[] = [];
  const errors: string[] = [];

  if (config.supabaseUrl && !/^https?:\/\//.test(config.supabaseUrl)) {
    errors.push('VITE_SUPABASE_URL must start with https:// or http://');
  }

  if (config.appEnv === 'production') {
    if (!config.appUrl.startsWith('https://')) {
      warnings.push('Production VITE_APP_URL should use HTTPS.');
    }
    if (!config.supabaseUrl || !config.supabaseAnonKey) {
      warnings.push('Supabase public environment variables are not configured for this build.');
    }
  }

  return {
    valid: errors.length === 0,
    warnings,
    errors,
  };
}
