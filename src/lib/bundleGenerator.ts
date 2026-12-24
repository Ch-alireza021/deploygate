import JSZip from 'jszip';
import type { FrameworkType } from './projectAnalyzer';
import { generateEnvTemplate } from './exportUtils';
import type { EnvVariableItem, Locale } from '../types/deployment';

export interface BundleFile {
  path: string;
  language: 'json' | 'yaml' | 'ts' | 'html' | 'sql' | 'md' | 'env' | 'css';
  content: string;
}

export interface BundleConfig {
  projectName: string;
  framework: FrameworkType;
  includeSupabase: boolean;
  includeCi: boolean;
  locale: Locale;
  envVars: EnvVariableItem[];
}

export function generateProjectBundle(config: BundleConfig): BundleFile[] {
  const { projectName, framework, includeSupabase, includeCi, locale, envVars } = config;
  const files: BundleFile[] = [];

  // 1. vercel.json tailored by framework
  if (framework === 'html') {
    files.push({
      path: 'vercel.json',
      language: 'json',
      content: JSON.stringify(
        {
          $schema: 'https://openapi.vercel.sh/vercel.json',
          cleanUrls: true,
          trailingSlash: false,
          headers: [
            {
              source: '/(.*)',
              headers: [
                { key: 'X-Content-Type-Options', value: 'nosniff' },
                { key: 'X-Frame-Options', value: 'DENY' },
                { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
              ],
            },
          ],
        },
        null,
        2,
      ),
    });

    files.push({
      path: 'index.html',
      language: 'html',
      content: `<!doctype html>
<html lang="${locale}" dir="${locale === 'fa' ? 'rtl' : 'ltr'}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${projectName}</title>
    <meta name="description" content="${projectName} — Deployed with Vercel" />
    <link rel="stylesheet" href="./style.css" />
  </head>
  <body>
    <main class="container">
      <h1>${projectName}</h1>
      <p>${locale === 'fa' ? 'سایت استاتیک شما آماده انتشار روی ورسل است.' : 'Your static website is ready for Vercel.'}</p>
    </main>
  </body>
</html>`,
    });

    files.push({
      path: 'style.css',
      language: 'css',
      content: `body {
  margin: 0;
  font-family: system-ui, -apple-system, sans-serif;
  background: #f8fafc;
  color: #0f172a;
}

.container {
  max-width: 720px;
  margin: 12vh auto;
  padding: 2rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
}`,
    });
  } else if (framework === 'vite') {
    files.push({
      path: 'vercel.json',
      language: 'json',
      content: JSON.stringify(
        {
          $schema: 'https://openapi.vercel.sh/vercel.json',
          framework: 'vite',
          installCommand: 'npm ci',
          buildCommand: 'npm run build',
          outputDirectory: 'dist',
          rewrites: [
            {
              source: '/((?!assets/|api/|favicon\\.ico|robots\\.txt|sitemap\\.xml).*)',
              destination: '/index.html',
            },
          ],
          headers: [
            {
              source: '/assets/(.*)',
              headers: [
                { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
              ],
            },
            {
              source: '/(.*)',
              headers: [
                { key: 'X-Content-Type-Options', value: 'nosniff' },
                { key: 'X-Frame-Options', value: 'DENY' },
                { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
              ],
            },
          ],
        },
        null,
        2,
      ),
    });
  } else {
    files.push({
      path: 'vercel.json',
      language: 'json',
      content: JSON.stringify(
        {
          $schema: 'https://openapi.vercel.sh/vercel.json',
          framework: 'nextjs',
          installCommand: 'npm ci',
          buildCommand: 'npm run build',
          headers: [
            {
              source: '/(.*)',
              headers: [
                { key: 'X-Content-Type-Options', value: 'nosniff' },
                { key: 'X-Frame-Options', value: 'DENY' },
                { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
              ],
            },
          ],
        },
        null,
        2,
      ),
    });

    files.push({
      path: 'next.config.ts',
      language: 'ts',
      content: `import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    formats: ['image/avif', 'image/webp'],${
      includeSupabase
        ? `
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],`
        : ''
    }
  },
};

export default nextConfig;`,
    });
  }

  // 2. .env.example (never contains real secret values or deploy hook URLs)
  files.push({
    path: '.env.example',
    language: 'env',
    content: generateEnvTemplate(envVars),
  });

  // 3. .gitignore safeguard
  files.push({
    path: '.gitignore',
    language: 'env',
    content: `node_modules
dist
.next
.env
.env.local
.env.*.local
.vercel
*.log`,
  });

  // 4. GitHub Actions CI workflow
  if (includeCi && framework !== 'html') {
    files.push({
      path: '.github/workflows/ci.yml',
      language: 'yaml',
      content: `name: CI Verification (${projectName})

on:
  pull_request:
    branches: [main, develop]
  push:
    branches: [main]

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
          if [ -f .env.example ] && grep -Eq '^(VITE_|NEXT_PUBLIC_).*(SERVICE_ROLE|SECRET|PASSWORD|DATABASE_URL)' .env.example; then
            echo "ERROR: Privileged secret must not use a public prefix!"
            exit 1
          fi
      - run: npm run build`,
    });
  }

  // 5. Optional Supabase SQL migration
  if (includeSupabase) {
    files.push({
      path: 'supabase/migrations/20260101000000_initial_schema.sql',
      language: 'sql',
      content: `-- Initial schema for ${projectName} with Row Level Security
create extension if not exists "pgcrypto";

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  created_at timestamptz not null default now()
);

alter table public.items enable row level security;

create policy "items_select_own"
  on public.items for select
  using (auth.uid() = owner_id);

create policy "items_manage_own"
  on public.items for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);`,
    });
  }

  // 6. Beginner Deployment Checklist README
  files.push({
    path: 'DEPLOYMENT.md',
    language: 'md',
    content: `# ${projectName} — Vercel Deployment Guide

Framework: **${framework === 'html' ? 'Static HTML' : framework === 'vite' ? 'React + Vite' : 'Next.js App Router'}**

## Quick Launch Steps
1. Upload this project folder (including \`vercel.json\` and \`.gitignore\`) to a GitHub repository.
2. Go to https://vercel.com/new and import your GitHub repository.
3. Add any required environment variables listed in \`.env.example\` (never commit \`.env.local\`).
4. Click **Deploy** and verify the live HTTPS URL.
${includeSupabase ? '\n## Supabase Migrations\nApply SQL migrations under `supabase/migrations/` manually after reviewing RLS policies — never during the Vercel build command.\n' : ''}
## Rollback
In Vercel → Deployments, select the previous healthy deployment and click **Promote to Production**.`,
  });

  return files;
}

export async function downloadBundleAsZip(zipName: string, files: BundleFile[]): Promise<void> {
  const zip = new JSZip();
  for (const file of files) {
    zip.file(file.path, file.content);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${zipName.replace(/[^a-zA-Z0-9-_]/g, '-').toLowerCase() || 'vercel-bundle'}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
