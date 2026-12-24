# Deployment & Vercel Operations Guide

## 1. Local Development Setup
1. Install Node.js 22 LTS and npm 10+.
2. Copy `.env.example` to `.env.local` and fill in development values only.
3. Run `npm ci` followed by `npm run dev` on port `3000`.
4. Verify TypeScript checks (`npm run lint`) and production build (`npm run build`).

## 2. Environment Variable Configuration
Never commit `.env.local` or secret credentials. Maintain strict separation:
- **Public / Browser-safe**: `VITE_*` (or `NEXT_PUBLIC_*` in Next.js App Router).
- **Server-only**: `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `AUTH_SECRET`, `GEMINI_API_KEY`.

Validate required values in `src/lib/env.ts` before starting production workflows.

## 3. GitHub Integration
- Push code to GitHub with `main` designated as the production branch.
- Require `.github/workflows/ci.yml` status checks to pass before merging PRs.
- Protect `main` from direct force pushes.

## 4. Vercel Project Configuration
1. Import the GitHub repository into Vercel.
2. Vercel detects `vercel.json` automatically:
   - Install command: `npm ci`
   - Build command: `npm run build`
   - Output directory: `dist`
3. Configure separate environment variable scopes for **Development**, **Preview**, and **Production**.

## 5. Supabase Production Configuration
- Create separate Supabase projects for Staging/Preview and Production.
- Enable Row Level Security (RLS) on every public table.
- Restrict CORS / Redirect URLs to your Vercel production domain and preview pattern.
- Store file uploads in Supabase Storage buckets with explicit access policies instead of local filesystem storage.

## 6. Database Migration Instructions
Migrations live under `supabase/migrations/` and are version-controlled:
1. Never run migrations automatically inside the Vercel `buildCommand`.
2. Review every SQL file for destructive statements (`DROP TABLE`, `TRUNCATE`, column drops).
3. Test against staging first: `supabase link --project-ref <staging-ref> && supabase db push`.
4. After verification, apply to production during a controlled release window.

## 7. Preview Deployment Workflow
- Every pull request and non-production branch automatically triggers a Vercel Preview Deployment.
- Preview builds connect strictly to staging/preview environment variables and database instances.
- Validate EN/FA copy, RTL/LTR layout mirroring, dark/light contrast, and responsive breakpoints on the preview URL.

## 8. Production Deployment Workflow
1. Merge the approved PR into `main`.
2. Confirm GitHub Actions CI passes (`lint` + `build` + secret check).
3. Vercel promotes the verified build to Production.
4. Run post-deploy smoke checks directly on the live production URL (auth, RLS, uploads, localization, error boundaries).

## 9. Rollback and Recovery Procedures
- **Application Rollback**: In Vercel → Deployments, select the last known good deployment and click **Promote to Production** (instant rollback).
- **Database Recovery**: Use Supabase Point-in-Time Recovery (PITR) or apply a reviewed forward-fix migration. Avoid ad-hoc manual edits to production tables.
