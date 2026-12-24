import type {
  ConfigArtifact,
  DocChapter,
  EnvVariableItem,
  MigrationRecord,
  ReadinessItem,
  RlsPolicyRecord,
} from '../types/deployment';

export const INITIAL_ENV_VARS: EnvVariableItem[] = [
  {
    id: 'env-app-url',
    key: 'VITE_APP_URL',
    scope: 'public',
    required: true,
    exampleValue: 'https://your-app.vercel.app',
    description: {
      en: 'Public canonical application URL for each environment (localhost, preview URL, production domain).',
      fa: 'آدرس عمومی اصلی برنامه برای هر محیط (لوکال، پیش‌نمایش، دامنه پروداکشن).',
    },
    environments: { local: true, preview: true, production: true },
  },
  {
    id: 'env-app-env',
    key: 'VITE_APP_ENV',
    scope: 'public',
    required: true,
    exampleValue: 'production',
    description: {
      en: 'Explicit environment identifier used by runtime validation (development, preview, or production).',
      fa: 'شناسه صریح محیط برای اعتبارسنجی زمان اجرا (development، preview یا production).',
    },
    environments: { local: true, preview: true, production: true },
  },
  {
    id: 'env-supa-url',
    key: 'VITE_SUPABASE_URL',
    scope: 'public',
    required: true,
    exampleValue: 'https://YOUR_PROJECT_REF.supabase.co',
    description: {
      en: 'Supabase project HTTPS endpoint. Use separate projects for staging and production.',
      fa: 'آدرس HTTPS پروژه سوپابیس. برای استیجینگ و پروداکشن حتماً پروژه‌های جداگانه بسازید.',
    },
    environments: { local: true, preview: true, production: false },
  },
  {
    id: 'env-supa-anon',
    key: 'VITE_SUPABASE_ANON_KEY',
    scope: 'public',
    required: true,
    exampleValue: 'YOUR_SUPABASE_ANON_KEY',
    description: {
      en: 'Public anonymous client key — safe in browsers only when Row Level Security (RLS) is enforced.',
      fa: 'کلید عمومی کلاینت — تنها زمانی ایمن است که RLS روی جداول فعال باشد.',
    },
    environments: { local: true, preview: true, production: false },
  },
  {
    id: 'env-locale',
    key: 'VITE_DEFAULT_LOCALE',
    scope: 'public',
    required: false,
    exampleValue: 'en',
    description: {
      en: 'Default initial locale when no saved browser preference exists (en or fa).',
      fa: 'زبان پیش‌فرض اولیه در صورت نبود تنظیم ذخیره‌شده در مرورگر (en یا fa).',
    },
    environments: { local: true, preview: true, production: true },
  },
  {
    id: 'env-supa-service',
    key: 'SUPABASE_SERVICE_ROLE_KEY',
    scope: 'server',
    required: true,
    exampleValue: 'YOUR_SERVER_ONLY_SERVICE_ROLE_KEY',
    description: {
      en: 'Privileged Supabase key that bypasses RLS. Restrict strictly to Vercel server-side functions.',
      fa: 'کلید ممتاز سوپابیس با دسترسی کامل (عبور از RLS). فقط در توابع سمت سرور مجاز است.',
    },
    environments: { local: true, preview: false, production: false },
  },
  {
    id: 'env-db-url',
    key: 'DATABASE_URL',
    scope: 'server',
    required: true,
    exampleValue: 'postgresql://postgres:PASSWORD@db.PROJECT.supabase.co:5432/postgres',
    description: {
      en: 'Direct PostgreSQL connection string used strictly for controlled migration CLI execution.',
      fa: 'رشته اتصال مستقیم PostgreSQL فقط برای اجرای کنترل‌شده مایگریشن‌ها با CLI.',
    },
    environments: { local: true, preview: false, production: false },
  },
  {
    id: 'env-auth-secret',
    key: 'AUTH_SECRET',
    scope: 'server',
    required: true,
    exampleValue: 'REPLACE_WITH_32_BYTE_RANDOM_SECRET',
    description: {
      en: 'Cryptographic signing secret for sessions and tokens. Generate independently per environment.',
      fa: 'کلید امضای رمزنگاری‌شده برای نشست‌ها و توکن‌ها. برای هر محیط مستقل تولید شود.',
    },
    environments: { local: true, preview: true, production: false },
  },
];

export const INITIAL_READINESS_CHECKS: ReadinessItem[] = [
  {
    id: 'chk-build',
    category: 'build',
    title: { en: 'Successful production build', fa: 'موفقیت بیلد پروداکشن' },
    description: {
      en: 'Clean `npm run build` succeeds with zero bundler errors and produces static assets in `dist/`.',
      fa: 'اجرای `npm run build` بدون خطا به پایان برسد و فایل‌های نهایی در `dist/` تولید شوند.',
    },
    verificationHint: {
      en: 'Run npm ci && npm run build locally and verify GitHub Actions passes.',
      fa: 'دستور npm ci && npm run build را اجرا کرده و قبولی گیت‌هاب اکشن را تایید کنید.',
    },
    status: 'verified',
    note: '',
  },
  {
    id: 'chk-ts',
    category: 'build',
    title: { en: 'TypeScript compilation', fa: 'کامپایل بدون خطای تایپ‌اسکریپت' },
    description: {
      en: 'Strict type checking (`npm run lint` / `tsc --noEmit`) completes cleanly across all modules.',
      fa: 'بررسی تایپ‌ها (`npm run lint` / `tsc --noEmit`) بدون هیچ خطایی در کل پروژه انجام شود.',
    },
    verificationHint: {
      en: 'Confirm zero TS diagnostics before merging into main.',
      fa: 'پیش از ادغام در شاخه main از نبود خطای تایپ‌اسکریپت مطمئن شوید.',
    },
    status: 'verified',
    note: '',
  },
  {
    id: 'chk-eslint',
    category: 'build',
    title: { en: 'CI/CD checks & branch protection', fa: 'بررسی‌های CI/CD و محافظت شاخه اصلی' },
    description: {
      en: 'GitHub Actions workflow runs build, typecheck, secret prefix scan, and SQL safety checks on PRs.',
      fa: 'پایپ‌لاین گیت‌هاب اکشن بیلد، تایپ‌چک، بررسی پیشوند کلیدها و اسکن SQL را روی PRها اجرا کند.',
    },
    verificationHint: {
      en: 'Enable required status checks for `.github/workflows/ci.yml` on branch `main`.',
      fa: 'وضعیت اجباری `.github/workflows/ci.yml` را در تنظیمات محافظت شاخه `main` فعال کنید.',
    },
    status: 'pending',
    note: '',
  },
  {
    id: 'chk-env-sec',
    category: 'security',
    title: { en: 'Environment variable isolation', fa: 'جداسازی و امنیت متغیرهای محیطی' },
    description: {
      en: 'No hardcoded credentials in source code; service role keys never use public `VITE_` or `NEXT_PUBLIC_` prefixes.',
      fa: 'هیچ کلیدی در کد هاردکد نشده باشد و کلیدهای حساس هرگز پیشوند عمومی نداشته باشند.',
    },
    verificationHint: {
      en: 'Check `.env.example` and Vercel Environment Variables scope settings.',
      fa: 'فایل `.env.example` و محدوده متغیرها در تنظیمات پروژه ورسل را بازبینی کنید.',
    },
    status: 'verified',
    note: '',
  },
  {
    id: 'chk-auth',
    category: 'security',
    title: { en: 'Authentication & authorization', fa: 'احراز هویت و کنترل دسترسی' },
    description: {
      en: 'Protected routes and Supabase redirect URLs are explicitly restricted to Preview and Production domains.',
      fa: 'مسیرهای محافظت‌شده و آدرس‌های بازگشت سوپابیس دقیقاً به دامنه‌های مجاز محدود باشند.',
    },
    verificationHint: {
      en: 'Verify callback URLs inside Supabase Auth → URL Configuration.',
      fa: 'آدرس‌های مجاز را در بخش Auth → URL Configuration سوپابیس بررسی کنید.',
    },
    status: 'pending',
    note: '',
  },
  {
    id: 'chk-headers',
    category: 'security',
    title: { en: 'Security & caching headers', fa: 'هدرهای امنیتی و کش پایدار' },
    description: {
      en: '`vercel.json` serves `X-Frame-Options: DENY`, `nosniff`, strict referrer policy, and immutable asset cache.',
      fa: 'فایل `vercel.json` هدرهای امنیتی استاندارد و کش طولانی‌مدت فایل‌های استاتیک را اعمال کند.',
    },
    verificationHint: {
      en: 'Inspect response headers on a live Vercel Preview Deployment.',
      fa: 'هدرهای پاسخ HTTP را روی آدرس پیش‌نمایش زنده ورسل بررسی کنید.',
    },
    status: 'verified',
    note: '',
  },
  {
    id: 'chk-supabase',
    category: 'database',
    title: { en: 'Supabase staging & production separation', fa: 'جداسازی دیتابیس استیجینگ و پروداکشن' },
    description: {
      en: 'Preview deployments connect only to staging Supabase; production uses an isolated project instance.',
      fa: 'استقرارهای پیش‌نمایش فقط به استیجینگ وصل باشند و پروداکشن پروژه مجزای خود را داشته باشد.',
    },
    verificationHint: {
      en: 'Confirm distinct `VITE_SUPABASE_URL` values in Vercel Preview vs Production.',
      fa: 'مقدار متفاوت `VITE_SUPABASE_URL` را در Preview و Production ورسل تایید کنید.',
    },
    status: 'pending',
    note: '',
  },
  {
    id: 'chk-rls',
    category: 'database',
    title: { en: 'Database migrations & RLS policies', fa: 'مایگریشن‌ها و سیاست‌های امنیتی RLS' },
    description: {
      en: 'Every public table has Row Level Security enabled inside version-controlled SQL migrations.',
      fa: 'تمامی جداول عمومی در فایل‌های مایگریشن نسخه‌بندی‌شده دارای سیاست‌های RLS فعال باشند.',
    },
    verificationHint: {
      en: 'Review `supabase/migrations/` and run the SQL Safety Checker before pushing.',
      fa: 'پوشه `supabase/migrations/` را بازبینی و با ابزار بررسی ایمنی SQL اسکن کنید.',
    },
    status: 'pending',
    note: '',
  },
  {
    id: 'chk-uploads',
    category: 'database',
    title: { en: 'External file & image storage', fa: 'ذخیره‌سازی فایل‌ها و تصاویر خارج از فایل‌سیستم' },
    description: {
      en: 'Zero reliance on local server disk; uploads go directly to Supabase Storage buckets with policies.',
      fa: 'عدم وابستگی به دیسک محلی سرور و استفاده از Supabase Storage با سیاست‌های دسترسی صریح.',
    },
    verificationHint: {
      en: 'Confirm storage bucket MIME limits and authenticated upload policies.',
      fa: 'محدودیت نوع فایل و قوانین آپلود کاربران احرازهویت‌شده را تایید کنید.',
    },
    status: 'pending',
    note: '',
  },
  {
    id: 'chk-i18n',
    category: 'ux',
    title: { en: 'English & Persian localization', fa: 'بومی‌سازی کامل انگلیسی و فارسی' },
    description: {
      en: 'All navigation labels, tables, warnings, forms, and documentation render naturally in EN and FA.',
      fa: 'تمامی منوها، جداول، هشدارها، فرم‌ها و مستندات به صورت روان به هر دو زبان ترجمه شده باشند.',
    },
    verificationHint: {
      en: 'Toggle EN/فا across every workspace view and check for untranslated keys.',
      fa: 'کلید EN/فا را در تمام صفحات تغییر دهید و نبود متن ترجمه‌نشده را تایید کنید.',
    },
    status: 'verified',
    note: '',
  },
  {
    id: 'chk-rtl',
    category: 'ux',
    title: { en: 'RTL / LTR layout & dark / light themes', fa: 'چیدمان RTL/LTR و تم دارک و لایت' },
    description: {
      en: 'Direction flips cleanly (`dir="rtl"` / `dir="ltr"`) while code blocks stay LTR, with high contrast in both themes.',
      fa: 'جهت صفحه بدون به‌هم‌ریختگی تغییر کند، بلوک‌های کد LTR بمانند و کنتراست هر دو تم عالی باشد.',
    },
    verificationHint: {
      en: 'Test Persian + Dark, Persian + Light, English + Dark, and English + Light combinations.',
      fa: 'هر چهار ترکیب فارسی/انگلیسی و روشن/تاریک را روی موبایل و دسکتاپ بررسی کنید.',
    },
    status: 'verified',
    note: '',
  },
  {
    id: 'chk-errors',
    category: 'ux',
    title: { en: 'Responsive layouts & error handling', fa: 'طراحی واکنش‌گرا و مدیریت خطاها' },
    description: {
      en: 'No horizontal overflow on mobile viewports; empty states, validation warnings, and recovery flows are clear.',
      fa: 'نبود سرریز افقی در موبایل و نمایش شفاف حالت‌های خالی، هشدارهای اعتبارسنجی و بازیابی خطا.',
    },
    verificationHint: {
      en: 'Verify layout at 390px mobile and 1440px desktop widths on the live URL.',
      fa: 'نمایش را روی عرض ۳۹۰ پیکسل موبایل و ۱۴۴۰ پیکسل دسکتاپ بررسی کنید.',
    },
    status: 'verified',
    note: '',
  },
];

export const INITIAL_MIGRATIONS: MigrationRecord[] = [
  {
    id: 'mig-001',
    filename: '20260101000000_initial_schema.sql',
    appliedOn: { local: true, preview: true, production: false },
    createdAt: '2026-01-01',
    summary: {
      en: 'Creates projects, env_var_records, and readiness_checks tables with RLS enabled and composite indexes.',
      fa: 'ایجاد جداول projects، env_var_records و readiness_checks همراه با RLS فعال و ایندکس‌های ترکیبی.',
    },
    hasRls: true,
    sql: `create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  slug text not null unique,
  name text not null,
  production_branch text not null default 'main',
  default_locale text not null default 'en' check (default_locale in ('en', 'fa')),
  created_at timestamptz not null default now()
);

alter table public.projects enable row level security;

create policy "projects_select_own"
  on public.projects for select
  using (auth.uid() = owner_id);

create index if not exists idx_env_var_records_project_env
  on public.env_var_records (project_id, environment);`,
  },
  {
    id: 'mig-002',
    filename: '20260115000000_storage_buckets.sql',
    appliedOn: { local: true, preview: true, production: false },
    createdAt: '2026-01-15',
    summary: {
      en: 'Provisions private deployment-artifacts Supabase Storage bucket with authenticated owner policies.',
      fa: 'ایجاد باکت خصوصی deployment-artifacts در Supabase Storage با سیاست دسترسی مالک فایل.',
    },
    hasRls: true,
    sql: `insert into storage.buckets (id, name, public, file_size_limit)
values ('deployment-artifacts', 'deployment-artifacts', false, 10485760)
on conflict (id) do nothing;

create policy "artifacts_owner_read"
  on storage.objects for select
  using (
    bucket_id = 'deployment-artifacts'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "artifacts_owner_upload"
  on storage.objects for insert
  with check (
    bucket_id = 'deployment-artifacts'
    and auth.uid()::text = (storage.foldername(name))[1]
  );`,
  },
  {
    id: 'mig-003',
    filename: '20260201000000_audit_indexes.sql',
    appliedOn: { local: true, preview: false, production: false },
    createdAt: '2026-02-01',
    summary: {
      en: 'Adds non-blocking partial index for blocked readiness checks to keep dashboards fast.',
      fa: 'افزودن ایندکس جزئی غیرمسدودکننده برای موارد مسدود چک‌لیست جهت حفظ سرعت کوئری‌ها.',
    },
    hasRls: true,
    sql: `create index if not exists idx_readiness_blocked
  on public.readiness_checks (project_id, updated_at desc)
  where status = 'blocked';`,
  },
];

export const RLS_POLICIES: RlsPolicyRecord[] = [
  {
    id: 'pol-1',
    table: 'public.projects',
    policyName: 'projects_select_own',
    operation: 'SELECT',
    role: 'authenticated',
    expression: 'auth.uid() = owner_id',
    status: 'enforced',
  },
  {
    id: 'pol-2',
    table: 'public.projects',
    policyName: 'projects_insert_own',
    operation: 'INSERT',
    role: 'authenticated',
    expression: 'auth.uid() = owner_id',
    status: 'enforced',
  },
  {
    id: 'pol-3',
    table: 'public.env_var_records',
    policyName: 'env_vars_manage_owner',
    operation: 'ALL',
    role: 'authenticated',
    expression: 'exists (select 1 from projects where id = project_id and owner_id = auth.uid())',
    status: 'enforced',
  },
  {
    id: 'pol-4',
    table: 'public.readiness_checks',
    policyName: 'readiness_manage_owner',
    operation: 'ALL',
    role: 'authenticated',
    expression: 'exists (select 1 from projects where id = project_id and owner_id = auth.uid())',
    status: 'enforced',
  },
  {
    id: 'pol-5',
    table: 'storage.objects',
    policyName: 'artifacts_owner_upload',
    operation: 'INSERT',
    role: 'authenticated',
    expression: "bucket_id = 'deployment-artifacts' and auth.uid()::text = (storage.foldername(name))[1]",
    status: 'review',
  },
];

export const CONFIG_ARTIFACTS: ConfigArtifact[] = [
  {
    id: 'cfg-vercel',
    filename: 'vercel.json',
    path: '/vercel.json',
    language: 'json',
    summary: {
      en: 'Vercel build command, SPA fallback routing, immutable asset cache, and security headers.',
      fa: 'تنظیمات بیلد ورسل، مسیریابی SPA، کش پایدار فایل‌ها و هدرهای امنیتی HTTP.',
    },
    content: `{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "installCommand": "npm ci",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    {
      "source": "/((?!assets/|api/|favicon\\\\.ico|robots\\\\.txt|sitemap\\\\.xml).*)",
      "destination": "/index.html"
    }
  ],
  "headers": [
    {
      "source": "/assets/(.*)",
      "headers": [
        { "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }
      ]
    },
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
        { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()" }
      ]
    }
  ]
}`,
  },
  {
    id: 'cfg-ci',
    filename: 'ci.yml',
    path: '/.github/workflows/ci.yml',
    language: 'yaml',
    summary: {
      en: 'GitHub Actions pipeline verifying secret prefixes, TypeScript compilation, production build, and SQL safety.',
      fa: 'پایپ‌لاین گیت‌هاب اکشن برای بررسی کلیدها، کامپایل تایپ‌اسکریپت، بیلد و ایمنی مایگریشن‌ها.',
    },
    content: `name: CI & Vercel Deployment Verification

on:
  pull_request:
    branches: [main, develop]
  push:
    branches: [main, develop]

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - name: Check secret prefix isolation
        run: |
          if grep -Eq '^(VITE_|NEXT_PUBLIC_).*(SERVICE_ROLE|SECRET|PASSWORD|DATABASE_URL)' .env.example; then
            echo "ERROR: Server-only secret key must not use a public prefix!"
            exit 1
          fi
      - run: npm run lint
      - run: npm run build`,
  },
  {
    id: 'cfg-next',
    filename: 'next.config.ts (App Router Blueprint)',
    path: 'next.config.ts',
    language: 'ts',
    summary: {
      en: 'Reference Vercel-optimized configuration if migrating this SPA to Next.js App Router.',
      fa: 'پیکربندی مرجع بهینه برای ورسل در صورت مهاجرت پروژه به Next.js App Router.',
    },
    content: `import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;`,
  },
  {
    id: 'cfg-env-ts',
    filename: 'env.ts',
    path: '/src/lib/env.ts',
    language: 'ts',
    summary: {
      en: 'Runtime public environment validator and leak detector preventing privileged key exposure.',
      fa: 'اعتبارسنجی متغیرهای عمومی در زمان اجرا و تشخیص افشای تصادفی کلیدهای حساس.',
    },
    content: `const PRIVILEGED_PATTERNS = [
  'SERVICE_ROLE',
  'PRIVATE_KEY',
  'DATABASE_URL',
  'DB_PASSWORD',
  'AUTH_SECRET',
  'GEMINI_API_KEY',
];

export function isPublicKeyViolation(key: string): boolean {
  const upper = key.trim().toUpperCase();
  const isPublic = upper.startsWith('VITE_') || upper.startsWith('NEXT_PUBLIC_');
  return isPublic && PRIVILEGED_PATTERNS.some((p) => upper.includes(p));
}`,
  },
];

export const DOC_CHAPTERS: DocChapter[] = [
  {
    id: 'doc-local',
    index: '01',
    title: { en: 'Local Development Setup', fa: 'راه‌اندازی محیط توسعه محلی' },
    summary: {
      en: 'Bootstrap the repository cleanly using Node.js 22 LTS and isolated local environment variables.',
      fa: 'راه‌اندازی تمیز مخزن با Node.js 22 LTS و متغیرهای محیطی ایزوله مخصوص توسعه محلی.',
    },
    steps: {
      en: [
        'Clone the repository and install dependencies with npm ci.',
        'Duplicate .env.example to .env.local (never commit .env.local).',
        'Start the development server on http://localhost:3000.',
        'Run npm run lint && npm run build before pushing any branch.',
      ],
      fa: [
        'مخزن را کلون کرده و وابستگی‌ها را با دستور npm ci نصب کنید.',
        'فایل .env.example را با نام .env.local کپی کنید (هرگز آن را کامیت نکنید).',
        'سرور توسعه را روی آدرس http://localhost:3000 اجرا کنید.',
        'پیش از پوش کردن شاخه، دستور npm run lint && npm run build را اجرا کنید.',
      ],
    },
    command: 'cp .env.example .env.local && npm ci && npm run dev',
    commandLabel: { en: 'Bootstrap command', fa: 'دستور راه‌اندازی' },
  },
  {
    id: 'doc-env',
    index: '02',
    title: { en: 'Environment Variable Configuration', fa: 'پیکربندی متغیرهای محیطی' },
    summary: {
      en: 'Maintain clear boundaries between browser-exposed public keys and privileged server-only credentials.',
      fa: 'مرز بین کلیدهای عمومی قابل نمایش در مرورگر و کلیدهای حساس سمت سرور را کاملاً شفاف نگه دارید.',
    },
    steps: {
      en: [
        'Prefix client-safe variables with VITE_ (or NEXT_PUBLIC_ in Next.js App Router).',
        'Keep SUPABASE_SERVICE_ROLE_KEY, DATABASE_URL, and AUTH_SECRET strictly unprefixed.',
        'Configure distinct values in Vercel for Development, Preview, and Production scopes.',
      ],
      fa: [
        'متغیرهای ایمن برای مرورگر را با پیشوند VITE_ (یا NEXT_PUBLIC_ در نکست) تعریف کنید.',
        'کلیدهای SUPABASE_SERVICE_ROLE_KEY، DATABASE_URL و AUTH_SECRET را بدون پیشوند عمومی نگه دارید.',
        'در پنل ورسل، مقادیر مجزا برای سه سطح Development، Preview و Production تنظیم کنید.',
      ],
    },
    callout: {
      en: 'Never hardcode URLs, keys, or database credentials directly in source files.',
      fa: 'هرگز آدرس‌ها، کلیدهای API یا رمز دیتابیس را به‌صورت مستقیم در سورس کد قرار ندهید.',
    },
  },
  {
    id: 'doc-github',
    index: '03',
    title: { en: 'GitHub Integration & CI Gates', fa: 'اتصال گیت‌هاب و بررسی‌های CI' },
    summary: {
      en: 'Enforce automated type checks, secret scanning, and build verification before merging code.',
      fa: 'اجباری کردن بررسی تایپ، اسکن پیشوند کلیدها و بیلد خودکار پیش از ادغام کد در شاخه اصلی.',
    },
    steps: {
      en: [
        'Designate main as the protected production branch in GitHub repository settings.',
        'Require the CI & Vercel Deployment Verification workflow (.github/workflows/ci.yml) to pass.',
        'Disallow direct force pushes to main and require PR reviews.',
      ],
      fa: [
        'شاخه main را در تنظیمات مخزن گیت‌هاب به‌عنوان شاخه محافظت‌شده پروداکشن انتخاب کنید.',
        'قبولی پایپ‌لاین .github/workflows/ci.yml را شرط اجباری ادغام PRها قرار دهید.',
        'اجازه force push مستقیم روی شاخه main را ببندید.',
      ],
    },
  },
  {
    id: 'doc-vercel',
    index: '04',
    title: { en: 'Vercel Project Configuration', fa: 'پیکربندی پروژه در ورسل' },
    summary: {
      en: 'Deploy zero-config from GitHub using the checked-in vercel.json specification.',
      fa: 'استقرار مستقیم از گیت‌هاب با فایل آماده vercel.json بدون نیاز به تغییرات معماری.',
    },
    steps: {
      en: [
        'Import the GitHub repository into Vercel and select the Vite framework preset.',
        'Verify Install Command is npm ci, Build Command is npm run build, and Output Directory is dist.',
        'Confirm custom headers and SPA rewrite rules from vercel.json apply on first preview URL.',
      ],
      fa: [
        'مخزن گیت‌هاب را در ورسل ایمپورت کنید و فریم‌ورک Vite را انتخاب نمایید.',
        'مطمئن شوید دستورات npm ci، npm run build و پوشه خروجی dist تنظیم شده‌اند.',
        'اعمال هدرهای امنیتی و قوانین rewrite از فایل vercel.json را روی لینک پیش‌نمایش بررسی کنید.',
      ],
    },
    command: 'npx vercel --prod',
    commandLabel: { en: 'Optional CLI production deploy', fa: 'دستور اختیاری دیپلوی با CLI' },
  },
  {
    id: 'doc-supabase',
    index: '05',
    title: { en: 'Supabase Production Configuration', fa: 'پیکربندی سوپابیس پروداکشن' },
    summary: {
      en: 'Isolate staging and production PostgreSQL databases, enforce RLS, and configure Storage buckets.',
      fa: 'جداسازی دیتابیس استیجینگ و پروداکشن، فعال‌سازی RLS و تنظیم باکت‌های ذخیره فایل.',
    },
    steps: {
      en: [
        'Provision separate Supabase projects for Staging/Preview and Production.',
        'Enable Row Level Security (RLS) on every table exposed to client queries.',
        'Whitelist only exact Vercel Production and Preview domains in Auth redirect settings.',
        'Enable Point-in-Time Recovery (PITR) backups on the production database.',
      ],
      fa: [
        'برای محیط‌های استیجینگ و پروداکشن دو پروژه جداگانه در سوپابیس بسازید.',
        'قابلیت Row Level Security (RLS) را روی همه جداول عمومی فعال کنید.',
        'در تنظیمات احراز هویت، فقط دامنه‌های دقیق ورسل را مجاز کنید.',
        'پشتیبان‌گیری خودکار (PITR) را روی دیتابیس پروداکشن فعال نمایید.',
      ],
    },
  },
  {
    id: 'doc-migrations',
    index: '06',
    title: { en: 'Database Migration Instructions', fa: 'راهنمای اجرای مایگریشن‌های دیتابیس' },
    summary: {
      en: 'Apply version-controlled SQL migrations safely through a reviewed release window — never inside builds.',
      fa: 'اعمال کنترل‌شده مایگریشن‌های نسخه‌بندی‌شده SQL پس از بازبینی — هرگز در حین فرآیند بیلد.',
    },
    steps: {
      en: [
        'Create timestamped SQL files under supabase/migrations/ and commit them via PR.',
        'Run the SQL Safety Checker for destructive operations (DROP TABLE, TRUNCATE, dropped columns).',
        'Push to staging first, verify RLS policies and queries, then apply to production.',
      ],
      fa: [
        'فایل‌های SQL دارای زمان‌بندی را در مسیر supabase/migrations/ بسازید و با PR ثبت کنید.',
        'دستورات پرخطر را با ابزار بررسی ایمنی SQL پیش از اجرا کنترل کنید.',
        'ابتدا روی استیجینگ تست کرده، سپس در پنجره انتشار کنترل‌شده روی پروداکشن اعمال کنید.',
      ],
    },
    command: 'supabase link --project-ref <PROJECT_REF> && supabase db push',
    commandLabel: { en: 'Controlled migration push', fa: 'دستور اعمال مایگریشن' },
  },
  {
    id: 'doc-preview',
    index: '07',
    title: { en: 'Preview Deployment Workflow', fa: 'فرآیند استقرار پیش‌نمایش (Preview)' },
    summary: {
      en: 'Validate every pull request on a live HTTPS Vercel Preview URL connected to staging data.',
      fa: 'بررسی هر درخواست ادغام روی لینک زنده و ایمن پیش‌نمایش ورسل متصل به دیتابیس استیجینگ.',
    },
    steps: {
      en: [
        'Open a pull request to trigger an automatic Vercel Preview Deployment.',
        'Verify both English (LTR) and Persian (RTL) rendering along with Dark and Light themes.',
        'Confirm zero console errors, proper image loading, and responsive mobile layouts.',
      ],
      fa: [
        'با باز کردن Pull Request، استقرار خودکار پیش‌نمایش ورسل فعال می‌شود.',
        'حالت‌های انگلیسی (LTR) و فارسی (RTL) را همراه با تم دارک و لایت بررسی کنید.',
        'نبود خطای کنسول، نمایش صحیح تصاویر و چیدمان موبایل را روی لینک پیش‌نمایش تایید نمایید.',
      ],
    },
  },
  {
    id: 'doc-prod',
    index: '08',
    title: { en: 'Production Deployment Workflow', fa: 'فرآیند انتشار پروداکشن' },
    summary: {
      en: 'Promote verified changes and run post-deploy verification on the actual production URL.',
      fa: 'انتشار تغییرات تاییدشده و انجام بررسی نهایی مستقیم روی آدرس واقعی محیط پروداکشن.',
    },
    steps: {
      en: [
        'Merge the approved PR into main after all CI checks and preview reviews pass.',
        'Wait for Vercel to mark the Production deployment as Ready.',
        'Verify authentication, RLS access, uploads, EN/FA switching, and live error logs directly in production.',
      ],
      fa: [
        'پس از قبولی تمام بررسی‌های CI و تایید پیش‌نمایش، PR را در شاخه main ادغام کنید.',
        'تا آماده شدن وضعیت استقرار در ورسل صبر کنید.',
        'احراز هویت، RLS، آپلود، تغییر زبان و لاگ‌های زنده را مستقیم روی دامنه اصلی تایید کنید.',
      ],
    },
  },
  {
    id: 'doc-rollback',
    index: '09',
    title: { en: 'Rollback & Recovery Procedures', fa: 'روش‌های بازگشت به نسخه قبل و بازیابی' },
    summary: {
      en: 'Recover quickly from broken releases without destructive manual edits.',
      fa: 'بازیابی سریع و ایمن پس از بروز خطا در انتشار بدون دستکاری دستی مخرب.',
    },
    steps: {
      en: [
        'In Vercel → Deployments, select the last healthy deployment and click Promote to Production.',
        'For schema regressions, deploy a reviewed forward-fix SQL migration rather than dropping data.',
        'Use Supabase Point-in-Time Recovery (PITR) if data corruption requires timestamp restoration.',
      ],
      fa: [
        'در بخش Deployments پنل ورسل، آخرین نسخه سالم را انتخاب کرده و روی Promote to Production بزنید.',
        'برای خطای اسکیما، یک مایگریشن اصلاحی بازبینی‌شده اعمال کنید تا داده‌ای حذف نشود.',
        'در صورت آسیب داده‌ای جدی، از بازیابی لحظه‌ای سوپابیس (PITR) استفاده کنید.',
      ],
    },
  },
];

export const SAFE_SQL_SAMPLE = `-- Safe additive migration with Row Level Security
create table if not exists public.release_notes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  locale text not null check (locale in ('en', 'fa')),
  summary text not null,
  created_at timestamptz not null default now()
);

alter table public.release_notes enable row level security;

create policy "release_notes_select_owner"
  on public.release_notes for select
  using (
    exists (
      select 1 from public.projects
      where projects.id = release_notes.project_id
        and projects.owner_id = auth.uid()
    )
  );`;

export const RISKY_SQL_SAMPLE = `-- Risky migration example (triggers safety findings)
drop table public.legacy_sessions;

truncate table public.temp_uploads;

create table public.public_feedback (
  id uuid primary key default gen_random_uuid(),
  message text not null
);`;
