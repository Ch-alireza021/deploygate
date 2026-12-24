# DeployGate — Guided Vercel Deployment Studio

Transform DeployGate into a step-by-step, beginner-friendly deployment studio where anyone—even with zero DevOps background—can inspect a website project (static HTML, React/Vite, or Next.js), fix common mistakes automatically, download a complete ready-to-deploy ZIP bundle, and trigger a real Vercel deployment directly through a calm bilingual (English/Persian, Light/Dark) interface—100% deployable on Vercel's free Hobby tier with no mandatory paid database.

## User Review & Critical Decisions

> [!IMPORTANT] Confirm these confirmed product decisions before execution.

- **Confirmed Decision 1 — Both Deployment Modes**: Users get a downloadable ready-to-deploy project configuration bundle **and** direct real Vercel deployment options (official one-click Vercel import link + direct Deploy Hook trigger via server proxy).
- **Confirmed Decision 2 — Supported Site Types**: Full guided support for **Static HTML/CSS/JS**, **React / Vite**, and **Next.js App Router** projects.
- **Confirmed Decision 3 — Free-First Project Panel & History**: Full multi-project dashboard, saved deployment history, and editable project settings stored locally in the browser by default so hosting on Vercel stays completely free with zero database setup required. An optional Supabase migration blueprint remains built in for users who later want cross-device cloud sync.
- **Confirmed Decision 4 — Free Automated Error Detection & Fixes**: Deterministic, zero-cost diagnostics automatically inspect repository structure, uploaded `package.json`/HTML files, pasted build logs, and live deployed URLs—flagging common errors and offering plain-language Persian/English fixes with one-click config auto-fixes.

## 1. Overview & Core Concept

- **What It Does**: Replaces a static checklist-only workspace with an action-oriented **Guided Launch Studio** paired with a **My Projects Panel**. A beginner creates a project, follows a clear 5-step launch wizard (Select Site Type → Inspect & Auto-Fix → Configure Environments & Check Safety → Generate Ready Bundle → Deploy & Verify Live Site), and tracks every deployment attempt in their saved project history.
- **Target Audience / Persona**: First-time builders, designers, freelancers, and students (Persian- and English-speaking) who have a website built in HTML, React/Vite, or Next.js and want to put it live on Vercel safely without memorizing CLI commands or dashboard menus.
- **Key Value**: Combines learning, automated preflight verification, one-click configuration generation, real Vercel launch triggers, and post-deploy live URL checks in a single workflow—turning a confusing multi-tool process into a guided, reversible sequence.

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **First-Time Start (My Projects Panel)**: Opens to a clean project hub showing active saved projects, their framework type, last status (Draft / Checked / Deployed), and a single dominant **Start New Deployment** action.
  2. **Step 1 — Choose Project & Source**: User picks framework (`Static HTML`, `React + Vite`, or `Next.js`), enters a project name, and chooses how to supply project info—paste a public GitHub repository URL, drop/select local project files (or `package.json`/`index.html`), or start from a clean template.
  3. **Step 2 — Automated Preflight Inspection & Fixer**: Runs instant checks (repo structure, `package.json` scripts, output directory mismatch, missing `index.html`, client-side secret leaks, SPA routing needs, RTL/LTR readiness). Every warning shows a plain-language explanation and a direct fix button or copyable instruction.
  4. **Step 3 — Environment Variables & Safety Check**: Guides beginners with visual explanations of Public (`VITE_` / `NEXT_PUBLIC_`) vs. Server-only variables, detects accidental privileged prefixes, and lets them mark Local/Preview/Production completion cleanly.
  5. **Step 4 — Ready-to-Deploy Bundle (ZIP Download)**: Dynamically generates tailored `vercel.json`, `.env.example`, GitHub CI workflow, deployment guide, and optional Supabase RLS migration—previewable side-by-side and downloadable as a single ZIP archive or individual files.
  6. **Step 5 — Deploy & Verify Live URL**: Offers three clear launch actions:
     - **One-Click Import to Vercel** (pre-filled official Vercel clone/import link for GitHub repos).
     - **Trigger Real Rebuild via Vercel Deploy Hook** (sends a verified server-side request to the user's Vercel Deploy Hook URL and records the timestamped result in Deployment History).
     - **Verify Live URL** (checks reachability, HTTPS, HTTP status, and key security headers on the deployed site).
  7. **Build Log Troubleshooter (Always Available)**: Users can paste any failed Vercel build log text; the analyzer identifies the exact error pattern (missing dependency, TypeScript error, wrong output directory, bad Node version, missing env var, ES module mismatch) and presents step-by-step Persian/English instructions to fix it.

- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Calm, structured engineering studio—focused, trustworthy, and approachable for beginners without cluttered dashboard noise.
  - *Color Palette & Mood* (60-30-10 discipline, complete Tailwind v4 `@custom-variant dark` class pairing):
    - Light canvas `#F8FAFC`, elevated flat surface `#FFFFFF`, hairline border `#E2E8F0`, primary text `#0F172A`, muted text `#64748B`, primary interactive accent `#0284C7` (cobalt-sky).
    - Dark canvas `#0B0F17`, elevated flat surface `#111827`, hairline border `#1F2937`, primary text `#F1F5F9`, muted text `#94A3B8`, accent `#38BDF8`.
    - Semantic states always paired with explicit text labels and icons: Emerald (ready/verified), Amber (caution/manual step), Rose (blocked/error).
  - *Typography & Hierarchy*: `Plus Jakarta Sans` (English), `Vazirmatn` (Persian), and `JetBrains Mono` strictly for code, keys, URLs, and tabular figures (`tabular-nums`). Code blocks and URLs stay cleanly isolated in LTR even when viewing the UI in RTL Persian mode.
  - *Component Styling & Layout*: Full-width responsive sidebar navigation (`My Projects`, `Launch Wizard`, `Log Troubleshooter`, `Database & RLS`, `Documentation`) with collapsible mobile drawer, single-elevation flat bordered surfaces, clean unboxed metadata separated by `·` rather than pill clutter, and crisp single-line controls (`whitespace-nowrap shrink-0`).

- **Interactive Feedback & Motion**: Smooth settling transitions (`<= 200ms`) on step switching, hover states, and theme/language toggles; clear skeleton/loading feedback during live GitHub inspection, Deploy Hook execution, and URL health verification; actionable empty states and inline validation errors with zero browser alert popups.

## 3. Key Product Decisions & Trade-Offs

- **Local-First Multi-Project Panel (Hybrid-Ready)**
  - *Chosen Approach*: Persist multiple projects, wizard progress, environment matrices, notes, and deployment history in browser `localStorage` with JSON backup export/import, while keeping the optional Supabase SQL schema included for future cloud accounts.
  - *Why*: Guarantees the owner can deploy DeployGate itself onto Vercel's free tier in minutes with zero database maintenance or login friction for beginners.
  - *Alternatives Considered*: Mandatory cloud auth + database would block instant first-time usage and require configuring secrets and external hosting before anyone could test the tool.

- **Dual Free-Safe Real Deployment Flow**
  - *Chosen Approach*: Pair one-click official Vercel import links (`vercel.com/new/clone`) with server-proxied **Vercel Deploy Hook** triggers and live URL verification—plus real ZIP config bundle export.
  - *Why*: Both work safely without storing long-lived Vercel admin API tokens inside the browser or requiring paid OAuth infrastructure.
  - *Alternatives Considered*: Asking beginners to paste full-account Vercel personal access tokens into browser forms creates high security risk and unnecessary complexity.

- **Deterministic Automated Inspection & Build Log Troubleshooter**
  - *Chosen Approach*: Fast rule-based inspector scanning public GitHub repo metadata/files, uploaded `package.json`/HTML files, pasted build logs, and HTTP response headers—with zero external AI API cost.
  - *Why*: Runs instantaneously, works reliably on free Vercel Hobby hosting with zero API keys or usage limits, and gives deterministic, verified fixes in both Persian and English.
  - *Alternatives Considered*: Paid LLM-based error analysis would add API key management and billing requirements, contradicting the user's free-deployment priority.

- **Dual-Runtime Server Routes (Vercel Serverless + Local Express)**
  - *Chosen Approach*: Implement small stateless server endpoints for inspecting public GitHub repositories, triggering validated Vercel Deploy Hooks, and checking live URL headers so they run both inside this preview server and natively as Vercel Serverless Functions.
  - *Why*: Eliminates browser CORS failures, keeps validation server-side, and requires zero architecture changes when moving to Vercel.

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```text
┌──────────────────────────────────────────────────────────────────────┐
│  Browser Client (React SPA · EN/FA RTL/LTR · Light/Dark Theme)       │
│  ┌────────────────┐  ┌─────────────────────┐  ┌───────────────────┐  │
│  │ Project Hub &  │  │ 5-Step Guided       │  │ Log Troubleshooter│  │
│  │ History Panel  │  │ Launch Wizard       │  │ & Docs / RLS Lab  │  │
│  └───────┬────────┘  └──────────┬──────────┘  └─────────┬─────────┘  │
│          └──────────────────────┼───────────────────────┘            │
│                    Local State & Safe JSON Backup                    │
│                 (Projects · Checks · Deploy History)                 │
│                    Client-Side ZIP Bundle Generator                  │
└─────────────────────────────────┬────────────────────────────────────┘
                                  │ HTTPS JSON (/api/*)
┌─────────────────────────────────▼────────────────────────────────────┐
│  Stateless Serverless Proxy Layer (Express dev / Vercel Functions)   │
│  ┌──────────────────┐  ┌───────────────────┐  ┌───────────────────┐  │
│  │ GitHub Preflight │  │ Deploy Hook Proxy │  │ Live URL Verifier │  │
│  │ Inspector        │  │ (Strict Allowlist)│  │ (Header & Status) │  │
│  └────────┬─────────┘  └─────────┬─────────┘  └─────────┬─────────┘  │
└───────────┼──────────────────────┼──────────────────────┼────────────┘
            ▼                      ▼                      ▼
     api.github.com         api.vercel.com          Public HTTPS
   (Public Repo API)    (User Deploy Hook URL)    Deployed Site URL
```

- **Data Model & State**:
  - `ProjectRecord`: `id`, `name`, `framework` (`html` | `vite` | `nextjs`), `repoUrl`, `productionUrl`, `deployHookUrl` (stored strictly in session or optional opt-in without exposing secrets in exports), `envVars`, `readinessChecks`, `preflightResults`, `migrations`, `currentStep`, `updatedAt`.
  - `DeployHistoryEntry`: `id`, `projectId`, `method` (`zip` | `vercel-import` | `deploy-hook` | `url-check`), `status` (`success` | `warning` | `failed`), `timestamp`, `summary`, `liveUrl`.
  - `DiagnosticFinding`: `id`, `severity` (`critical` | `warning` | `pass`), `ruleKey`, bilingual title/explanation/fix steps, and optional auto-fix action.
  - `TroubleshootingMatch`: structured error patterns matching common Vercel, npm, TypeScript, Vite, and Next.js build failures with plain-language Persian/English remediation steps.

- **Interactive Component & State Mapping**:
  - **My Projects Panel**: Create, duplicate, edit, delete, search, filter by framework, and export/import project JSON backups.
  - **Launch Wizard**: Stateful 5-step stepper preserving progress per project, allowing forward/backward navigation, real GitHub public repo inspection via `/api/inspect-repo`, local file upload reading in browser memory (`package.json`, `index.html`, `vercel.json`) with instant analysis, inline env editing with leak checks, dynamic ZIP bundle generation (`jszip`) with individual file copy/preview, one-click Vercel import link builder, Deploy Hook trigger via `/api/trigger-deploy`, and live URL health verification via `/api/check-url`.
  - **Log Troubleshooter**: Text input with sample failing logs (missing script, TS error, wrong output directory, secret leak, Node mismatch) producing live matched fixes with copyable commands.
  - **Database & RLS / Documentation**: Preserves the existing interactive SQL safety scanner, migration matrix, and bilingual 9-chapter deployment guide, enhanced with beginner-friendly context.

- **Key Security Safeguards**:
  - All server-side outbound fetches strictly enforce `https:` schemes and host allowlists (public GitHub API for repo inspection, `api.vercel.com/v1/integrations/deploy/...` for Deploy Hooks) and block private, loopback, or metadata IP ranges on live URL checks.
  - Deploy Hook URLs and any sensitive notes are excluded from downloaded `.env.example` templates and shared readiness reports so users cannot accidentally leak triggers or credentials.
  - All rendered user strings, pasted logs, and external repository metadata use safe React text bindings with zero raw HTML injection and strict input validation on every API route.
