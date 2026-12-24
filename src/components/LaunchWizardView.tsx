import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FolderUp,
  Globe,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  downloadBundleAsZip,
  generateProjectBundle,
} from '../lib/bundleGenerator';
import { isPublicKeyViolation } from '../lib/env';
import { copyToClipboard, downloadTextFile, generateEnvTemplate } from '../lib/exportUtils';
import {
  analyzeProject,
  detectFrameworkFromFiles,
  type FrameworkType,
} from '../lib/projectAnalyzer';
import type {
  DeployHistoryEntry,
  DeploymentEnv,
  EnvScope,
  EnvVariableItem,
  Locale,
  ProjectRecord,
} from '../types/deployment';

interface LaunchWizardViewProps {
  locale: Locale;
  project: ProjectRecord;
  onUpdateProject: (patch: Partial<ProjectRecord>) => void;
  onLogHistory: (entry: Omit<DeployHistoryEntry, 'id' | 'timestamp' | 'projectId'>) => void;
  onOpenTroubleshooter: () => void;
}

interface UrlCheckResult {
  url: string;
  reachable: boolean;
  httpStatus: number;
  latencyMs: number;
  https: boolean;
  headers: {
    contentType: string | null;
    cacheControl: string | null;
    xFrameOptions: string | null;
    xContentTypeOptions: string | null;
    referrerPolicy: string | null;
    strictTransportSecurity: string | null;
    server: string | null;
    vercelId: string | null;
  };
}

export function LaunchWizardView({
  locale,
  project,
  onUpdateProject,
  onLogHistory,
  onOpenTroubleshooter,
}: LaunchWizardViewProps) {
  const isFa = locale === 'fa';
  const NextIcon = isFa ? ArrowLeft : ArrowRight;
  const PrevIcon = isFa ? ArrowRight : ArrowLeft;
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Local inspection state
  const [inspecting, setInspecting] = useState(false);
  const [inspectError, setInspectError] = useState('');
  const [inspectSuccess, setInspectSuccess] = useState('');

  // Env variable add form
  const [newKey, setNewKey] = useState('');
  const [newScope, setNewScope] = useState<EnvScope>('public');
  const [newExample, setNewExample] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [envError, setEnvError] = useState('');

  // Bundle preview
  const [selectedBundlePath, setSelectedBundlePath] = useState('vercel.json');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [zipBusy, setZipBusy] = useState(false);

  // Deploy hook (kept strictly in session memory — never persisted to localStorage or exports)
  const [deployHookUrl, setDeployHookUrl] = useState('');
  const [triggering, setTriggering] = useState(false);
  const [triggerResult, setTriggerResult] = useState<{
    ok: boolean;
    message: string;
    jobId?: string | null;
  } | null>(null);

  // Live URL verification
  const [checkUrlInput, setCheckUrlInput] = useState(project.productionUrl);
  const [checkingUrl, setCheckingUrl] = useState(false);
  const [urlError, setUrlError] = useState('');
  const [urlResult, setUrlResult] = useState<UrlCheckResult | null>(null);

  const steps = [
    { num: 1, label: isFa ? 'انتخاب پروژه' : 'Project & Source' },
    { num: 2, label: isFa ? 'بررسی خودکار' : 'Preflight Check' },
    { num: 3, label: isFa ? 'متغیرها و امنیت' : 'Env & Safety' },
    { num: 4, label: isFa ? 'پکیج آماده' : 'Ready Bundle' },
    { num: 5, label: isFa ? 'دیپلوی و تست' : 'Deploy & Verify' },
  ];

  const findings = useMemo(
    () =>
      analyzeProject({
        framework: project.framework,
        rootFiles: project.rootFiles,
        packageJson: project.packageJson,
        envExampleContent: project.envExampleContent,
        envVars: project.envVars,
        indexHtmlContent: project.indexHtmlContent,
      }),
    [project],
  );

  const criticalCount = findings.filter((f) => f.severity === 'critical').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;
  const passCount = findings.filter((f) => f.severity === 'pass').length;

  // Real step-by-step requirement gates
  const hasProjectName = project.name.trim().length > 0;
  const hasProjectSource = project.rootFiles.length > 0 && project.lastCheckedAt !== null;
  const envLeakCount = project.envVars.filter((v) => isPublicKeyViolation(v.key)).length;
  const unconfiguredRequiredProd = project.envVars.filter(
    (v) => v.required && !v.environments.production && (project.includeSupabase || !v.key.includes('SUPABASE')),
  );

  const step1Passed = hasProjectName && hasProjectSource;
  const step2Passed = step1Passed && criticalCount === 0;
  const step3Passed =
    step2Passed && envLeakCount === 0 && (project.envReviewed === true || unconfiguredRequiredProd.length === 0);
  const step4Passed = step3Passed && Boolean(project.bundlePreparedAt);

  const getStepBlocker = (step: number): string | null => {
    if (step === 1) {
      if (!hasProjectName) {
        return isFa
          ? 'ابتدا نام پروژه را وارد کنید.'
          : 'Enter a project name first.';
      }
      if (!hasProjectSource) {
        return isFa
          ? 'برای رفتن به مرحله بعد، ابتدا مخزن عمومی گیت‌هاب را بررسی کنید یا فایل‌های پروژه را از سیستم انتخاب نمایید.'
          : 'Inspect a public GitHub repository or select local project files before continuing.';
      }
      return null;
    }
    if (step === 2) {
      if (criticalCount > 0) {
        return isFa
          ? `تا وقتی ${criticalCount} خطای مهم برطرف نشود و دوباره بررسی نکنید، امکان رفتن به مرحله بعد نیست.`
          : `Fix ${criticalCount} critical issue(s) and re-scan before continuing.`;
      }
      return null;
    }
    if (step === 3) {
      if (envLeakCount > 0) {
        return isFa
          ? `تعداد ${envLeakCount} کلید حساس با پیشوند عمومی وجود دارد. پیش از ادامه آن را اصلاح یا حذف کنید.`
          : `${envLeakCount} privileged key(s) use a public prefix. Remove or rename them first.`;
      }
      if (!project.envReviewed && unconfiguredRequiredProd.length > 0) {
        return isFa
          ? 'متغیرهای ضروری محیط Production را تایید کنید یا تیک «متغیرها را بررسی و تایید کردم» را بزنید.'
          : 'Confirm required Production variables or check the review confirmation box below.';
      }
      return null;
    }
    if (step === 4) {
      if (!project.bundlePreparedAt) {
        return isFa
          ? 'ابتدا پکیج کامل ZIP را دانلود کنید (یا حداقل فایل vercel.json را کپی کنید) تا بتوانید وارد مرحله دیپلوی شوید.'
          : 'Download the ZIP bundle (or copy vercel.json) before proceeding to deploy.';
      }
      return null;
    }
    return null;
  };

  const isStepUnlocked = (targetStep: number): boolean => {
    if (targetStep <= 1) return true;
    if (targetStep === 2) return step1Passed;
    if (targetStep === 3) return step2Passed;
    if (targetStep === 4) return step3Passed;
    if (targetStep === 5) return step4Passed;
    return false;
  };

  const currentStepBlocker = getStepBlocker(project.currentStep);
  const canAdvance = project.currentStep < 5 && currentStepBlocker === null;

  const bundleFiles = useMemo(
    () =>
      generateProjectBundle({
        projectName: project.name || 'my-site',
        framework: project.framework,
        includeSupabase: project.includeSupabase,
        includeCi: project.includeCi,
        locale,
        envVars: project.envVars,
      }),
    [project.name, project.framework, project.includeSupabase, project.includeCi, project.envVars, locale],
  );

  const activeBundleFile =
    bundleFiles.find((f) => f.path === selectedBundlePath) ?? bundleFiles[0];

  const goToStep = (step: number) => {
    const clamped = Math.max(1, Math.min(5, step));
    if (clamped > project.currentStep && !isStepUnlocked(clamped)) {
      return;
    }
    onUpdateProject({ currentStep: clamped, updatedAt: new Date().toISOString() });
  };

  const handleInspectGitHub = async () => {
    setInspectError('');
    setInspectSuccess('');
    if (!project.repoUrl.trim()) {
      setInspectError(
        isFa
          ? 'لینک مخزن عمومی گیت‌هاب را وارد کنید.'
          : 'Enter a public GitHub repository URL first.',
      );
      return;
    }

    setInspecting(true);
    try {
      const res = await fetch('/api/inspect-repo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoUrl: project.repoUrl }),
      });
      const data = (await res.json()) as {
        error?: string;
        repo?: { fullName: string; defaultBranch: string; htmlUrl: string };
        rootFiles?: string[];
        packageJson?: Record<string, unknown> | null;
        envExampleContent?: string | null;
      };

      if (!res.ok || data.error) {
        setInspectError(
          data.error ??
            (isFa ? 'بررسی مخزن ناموفق بود.' : 'Repository inspection failed.'),
        );
        onLogHistory({
          method: 'inspect',
          status: 'failed',
          summary: {
            en: `Failed to inspect ${project.repoUrl}`,
            fa: `بررسی مخزن ${project.repoUrl} ناموفق بود`,
          },
        });
        return;
      }

      const rootFiles = data.rootFiles ?? [];
      const detected = detectFrameworkFromFiles(rootFiles, data.packageJson ?? null);
      const nextFramework = detected ?? project.framework;
      const nextFindings = analyzeProject({
        framework: nextFramework,
        rootFiles,
        packageJson: data.packageJson ?? null,
        envExampleContent: data.envExampleContent ?? null,
        envVars: project.envVars,
        indexHtmlContent: null,
      });

      const crit = nextFindings.filter((f) => f.severity === 'critical').length;
      const warn = nextFindings.filter((f) => f.severity === 'warning').length;

      onUpdateProject({
        framework: nextFramework,
        repoUrl: data.repo?.htmlUrl ?? project.repoUrl,
        rootFiles,
        packageJson: data.packageJson ?? null,
        envExampleContent: data.envExampleContent ?? null,
        lastCheckedAt: new Date().toISOString(),
        lastCriticalCount: crit,
        lastWarningCount: warn,
        currentStep: 2,
        updatedAt: new Date().toISOString(),
      });

      setInspectSuccess(
        isFa
          ? `مخزن ${data.repo?.fullName ?? ''} با موفقیت بررسی شد.`
          : `Inspected ${data.repo?.fullName ?? 'repository'} successfully.`,
      );
      onLogHistory({
        method: 'inspect',
        status: crit > 0 ? 'warning' : 'success',
        summary: {
          en: `Scanned ${data.repo?.fullName ?? 'repo'} · ${crit} critical, ${warn} warnings`,
          fa: `بررسی ${data.repo?.fullName ?? 'مخزن'} · ${crit} خطای مهم، ${warn} هشدار`,
        },
      });
    } catch {
      setInspectError(
        isFa
          ? 'خطای شبکه هنگام ارتباط با سرور. می‌توانید فایل‌های پروژه را محلی انتخاب کنید.'
          : 'Network error while reaching the inspector. Try selecting local project files instead.',
      );
    } finally {
      setInspecting(false);
    }
  };

  const handleLocalFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setInspectError('');
    setInspectSuccess('');
    const list = e.target.files;
    if (!list || list.length === 0) return;

    const rootFiles: string[] = [];
    let packageJson: Record<string, unknown> | null = null;
    let envExampleContent: string | null = null;
    let indexHtmlContent: string | null = null;

    for (const file of Array.from(list)) {
      rootFiles.push(file.name);
      if (file.name === 'package.json') {
        try {
          packageJson = JSON.parse(await file.text()) as Record<string, unknown>;
        } catch {
          setInspectError(
            isFa
              ? 'فایل package.json معتبر نیست (خطای JSON).'
              : 'Selected package.json contains invalid JSON.',
          );
          return;
        }
      } else if (file.name === '.env.example') {
        envExampleContent = await file.text();
      } else if (file.name === 'index.html') {
        indexHtmlContent = await file.text();
      }
    }

    const detected = detectFrameworkFromFiles(rootFiles, packageJson);
    const nextFramework = detected ?? project.framework;
    const nextFindings = analyzeProject({
      framework: nextFramework,
      rootFiles,
      packageJson,
      envExampleContent,
      envVars: project.envVars,
      indexHtmlContent,
    });
    const crit = nextFindings.filter((f) => f.severity === 'critical').length;
    const warn = nextFindings.filter((f) => f.severity === 'warning').length;

    onUpdateProject({
      framework: nextFramework,
      rootFiles,
      packageJson,
      envExampleContent,
      indexHtmlContent,
      lastCheckedAt: new Date().toISOString(),
      lastCriticalCount: crit,
      lastWarningCount: warn,
      currentStep: 2,
      updatedAt: new Date().toISOString(),
    });

    setInspectSuccess(
      isFa
        ? `${rootFiles.length} فایل محلی بررسی شدند.`
        : `Analyzed ${rootFiles.length} local file(s) privately in your browser.`,
    );
    onLogHistory({
      method: 'inspect',
      status: crit > 0 ? 'warning' : 'success',
      summary: {
        en: `Scanned ${rootFiles.length} local file(s) · ${crit} critical, ${warn} warnings`,
        fa: `بررسی ${rootFiles.length} فایل محلی · ${crit} خطای مهم، ${warn} هشدار`,
      },
    });
    e.target.value = '';
  };

  const handleRerunCheck = () => {
    onUpdateProject({
      lastCheckedAt: new Date().toISOString(),
      lastCriticalCount: criticalCount,
      lastWarningCount: warningCount,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddEnvVar = (e: React.FormEvent) => {
    e.preventDefault();
    setEnvError('');
    const cleaned = newKey.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]*$/.test(cleaned)) {
      setEnvError(
        isFa
          ? 'نام کلید باید با حروف بزرگ انگلیسی، عدد یا _ باشد.'
          : 'Use uppercase letters, numbers, and underscores only.',
      );
      return;
    }
    if (project.envVars.some((v) => v.key.toUpperCase() === cleaned)) {
      setEnvError(isFa ? 'این کلید قبلاً ثبت شده است.' : 'This key already exists.');
      return;
    }
    const item: EnvVariableItem = {
      id: `env-${Date.now()}`,
      key: cleaned,
      scope: newScope,
      required: true,
      exampleValue: newExample.trim() || 'REPLACE_VALUE',
      description: {
        en: newDesc.trim() || 'Project environment variable.',
        fa: newDesc.trim() || 'متغیر محیطی پروژه.',
      },
      environments: { local: true, preview: false, production: false },
    };
    onUpdateProject({
      envVars: [item, ...project.envVars],
      updatedAt: new Date().toISOString(),
    });
    setNewKey('');
    setNewExample('');
    setNewDesc('');
  };

  const handleToggleEnvFlag = (id: string, env: DeploymentEnv) => {
    onUpdateProject({
      envVars: project.envVars.map((v) =>
        v.id === id ? { ...v, environments: { ...v.environments, [env]: !v.environments[env] } } : v,
      ),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRemoveEnvVar = (id: string) => {
    onUpdateProject({
      envVars: project.envVars.filter((v) => v.id !== id),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCopyBundleFile = async (path: string, content: string) => {
    const ok = await copyToClipboard(content);
    if (ok) {
      setCopiedPath(path);
      if (path === 'vercel.json' && !project.bundlePreparedAt) {
        onUpdateProject({
          bundlePreparedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
      setTimeout(() => setCopiedPath(null), 1800);
    }
  };

  const handleDownloadZip = async () => {
    setZipBusy(true);
    try {
      await downloadBundleAsZip(`${project.name}-vercel-bundle`, bundleFiles);
      onUpdateProject({
        bundlePreparedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      onLogHistory({
        method: 'zip',
        status: 'success',
        summary: {
          en: `Downloaded ZIP bundle (${bundleFiles.length} files)`,
          fa: `دانلود پکیج ZIP (${bundleFiles.length} فایل آماده)`,
        },
      });
    } finally {
      setZipBusy(false);
    }
  };

  const handleTriggerDeployHook = async (e: React.FormEvent) => {
    e.preventDefault();
    setTriggerResult(null);
    if (!deployHookUrl.trim()) return;
    setTriggering(true);
    try {
      const res = await fetch('/api/trigger-deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hookUrl: deployHookUrl.trim() }),
      });
      const data = (await res.json()) as {
        error?: string;
        triggered?: boolean;
        jobId?: string | null;
        state?: string;
      };
      if (!res.ok || data.error) {
        setTriggerResult({
          ok: false,
          message:
            data.error ??
            (isFa ? 'ارسال درخواست دیپلوی ناموفق بود.' : 'Deploy Hook trigger failed.'),
        });
        onLogHistory({
          method: 'deploy-hook',
          status: 'failed',
          summary: {
            en: 'Deploy Hook request rejected by Vercel',
            fa: 'درخواست Deploy Hook توسط ورسل رد شد',
          },
        });
        return;
      }

      setTriggerResult({
        ok: true,
        jobId: data.jobId,
        message: isFa
          ? `دیپلوی واقعی با موفقیت روی ورسل استارت خورد (وضعیت: ${data.state ?? 'PENDING'}).`
          : `Real Vercel deployment started (state: ${data.state ?? 'PENDING'}).`,
      });
      onLogHistory({
        method: 'deploy-hook',
        status: 'success',
        summary: {
          en: `Triggered real Vercel deploy${data.jobId ? ` (job ${data.jobId.slice(0, 10)})` : ''}`,
          fa: `دیپلوی واقعی ورسل استارت خورد${data.jobId ? ` (شناسه ${data.jobId.slice(0, 10)})` : ''}`,
        },
      });
    } catch {
      setTriggerResult({
        ok: false,
        message: isFa ? 'خطای شبکه هنگام تماس با ورسل.' : 'Network error calling deploy proxy.',
      });
    } finally {
      setTriggering(false);
    }
  };

  const handleCheckLiveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError('');
    setUrlResult(null);
    const target = checkUrlInput.trim();
    if (!target) return;

    setCheckingUrl(true);
    try {
      const res = await fetch('/api/check-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: target }),
      });
      const data = (await res.json()) as UrlCheckResult & { error?: string };
      if (!res.ok || data.error) {
        setUrlError(data.error ?? (isFa ? 'بررسی آدرس ناموفق بود.' : 'URL verification failed.'));
        onLogHistory({
          method: 'url-check',
          status: 'failed',
          summary: {
            en: `Failed to verify ${target}`,
            fa: `بررسی آدرس ${target} ناموفق بود`,
          },
          liveUrl: target,
        });
        return;
      }

      setUrlResult(data);
      onUpdateProject({ productionUrl: data.url, updatedAt: new Date().toISOString() });
      onLogHistory({
        method: 'url-check',
        status: data.reachable ? 'success' : 'warning',
        summary: {
          en: `HTTP ${data.httpStatus} · ${data.latencyMs}ms · ${data.https ? 'HTTPS' : 'HTTP'}`,
          fa: `پاسخ HTTP ${data.httpStatus} · ${data.latencyMs} میلی‌ثانیه`,
        },
        liveUrl: data.url,
      });
    } catch {
      setUrlError(isFa ? 'خطای شبکه هنگام بررسی آدرس.' : 'Network error checking URL.');
    } finally {
      setCheckingUrl(false);
    }
  };

  // Official Vercel Deploy Button — pre-fills repo, project name, and repo name so the
  // beginner only reviews and clicks "Deploy" on Vercel's own screen.
  const buildVercelImportUrl = (): string => {
    const repo = project.repoUrl.trim();
    if (repo.startsWith('https://github.com/')) {
      const segments = new URL(repo).pathname.split('/').filter(Boolean);
      const repoName = segments[1] ?? project.name;
      const params = new URLSearchParams({
        'repository-url': repo,
        'project-name': project.name || repoName,
        'repository-name': repoName,
      });
      return `https://vercel.com/new/clone?${params.toString()}`;
    }
    return 'https://vercel.com/new';
  };
  const vercelImportUrl = buildVercelImportUrl();
  const isGithubRepo = project.repoUrl.trim().startsWith('https://github.com/');

  const frameworkCards: { id: FrameworkType; title: string; desc: string }[] = [
    {
      id: 'html',
      title: isFa ? 'سایت ساده HTML / CSS / JS' : 'Static HTML / CSS / JS',
      desc: isFa
        ? 'بدون نیاز به بیلد یا npm؛ مناسب صفحات معرفی، نمونه‌کار و تمرین‌های ساده.'
        : 'Zero build step needed. Best for landing pages, portfolios, and simple sites.',
    },
    {
      id: 'vite',
      title: 'React + Vite',
      desc: isFa
        ? 'سریع و سبک با خروجی dist و پشتیبانی خودکار از مسیریابی SPA در ورسل.'
        : 'Fast single-page React app built to dist/ with SPA routing fallback.',
    },
    {
      id: 'nextjs',
      title: 'Next.js App Router',
      desc: isFa
        ? 'مناسب اپ‌های تمام‌قد با SSR، بهینه‌سازی تصویر و توابع سرور ورسل.'
        : 'Full-stack React framework with SSR, image optimization, and serverless routes.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-5">
        <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
          {project.name}
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          {isFa ? 'ویزارد قدم‌به‌قدم دیپلوی روی ورسل' : 'Guided Vercel Launch Wizard'}
        </h1>
      </header>

      {/* Stepper Bar */}
      <nav aria-label="Deployment steps" className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {steps.map((s) => {
          const active = project.currentStep === s.num;
          const unlocked = isStepUnlocked(s.num);
          const completed = unlocked && project.currentStep > s.num;
          return (
            <button
              key={s.num}
              type="button"
              disabled={!unlocked && s.num > project.currentStep}
              onClick={() => goToStep(s.num)}
              className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors text-start ${
                active
                  ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 border-slate-900 dark:border-sky-500 cursor-pointer'
                  : completed
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-900/70 cursor-pointer'
                    : unlocked
                      ? 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 cursor-pointer'
                      : 'bg-slate-100/70 dark:bg-slate-900/40 text-slate-400 dark:text-slate-600 border-slate-200 dark:border-slate-800/70 cursor-not-allowed opacity-75'
              }`}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono tabular-nums shrink-0">{s.num}.</span>
                <span className="truncate">{s.label}</span>
              </span>
              {!unlocked && s.num > project.currentStep && (
                <Lock className="w-3.5 h-3.5 shrink-0 opacity-70" />
              )}
            </button>
          );
        })}
      </nav>

      {/* STEP 1: Project & Source */}
      {project.currentStep === 1 && (
        <section className="space-y-6">
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
            <label className="block space-y-1.5 max-w-md">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isFa ? 'نام پروژه' : 'Project name'}
              </span>
              <input
                type="text"
                value={project.name}
                onChange={(e) =>
                  onUpdateProject({ name: e.target.value, updatedAt: new Date().toISOString() })
                }
                placeholder={isFa ? 'مثلاً: فروشگاه من' : 'e.g. My Portfolio Site'}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </label>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isFa ? 'نوع سایت شما چیست؟' : 'What kind of website are you deploying?'}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {frameworkCards.map((fw) => {
                  const selected = project.framework === fw.id;
                  return (
                    <button
                      key={fw.id}
                      type="button"
                      onClick={() =>
                        onUpdateProject({ framework: fw.id, updatedAt: new Date().toISOString() })
                      }
                      className={`p-4 rounded-xl border text-start space-y-1.5 transition-colors cursor-pointer ${
                        selected
                          ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/30 text-slate-900 dark:text-slate-50'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
                      }`}
                    >
                      <p className="text-sm font-semibold">{fw.title}</p>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {fw.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* GitHub URL inspection */}
            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                  {isFa ? 'روش ۱: بررسی مستقیم مخزن گیت‌هاب' : 'Option 1: Inspect Public GitHub Repo'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isFa
                    ? 'لینک مخزن عمومی گیت‌هاب خود را وارد کنید تا ساختار فایل‌ها و تنظیمات بیلد خودکار بررسی شوند.'
                    : 'Paste a public GitHub repository URL to inspect root files, package.json, and readiness automatically.'}
                </p>
              </div>
              <input
                type="url"
                dir="ltr"
                value={project.repoUrl}
                onChange={(e) =>
                  onUpdateProject({ repoUrl: e.target.value, updatedAt: new Date().toISOString() })
                }
                placeholder="https://github.com/username/my-site"
                className="w-full px-3.5 py-2.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="button"
                disabled={inspecting}
                onClick={handleInspectGitHub}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {inspecting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {inspecting
                    ? isFa
                      ? 'در حال بررسی…'
                      : 'Inspecting…'
                    : isFa
                      ? 'بررسی مخزن و ادامه'
                      : 'Inspect Repo & Continue'}
                </span>
              </button>
            </div>

            {/* Local file inspection */}
            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                  {isFa ? 'روش ۲: انتخاب فایل‌های پروژه از سیستم' : 'Option 2: Check Local Project Files'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isFa
                    ? 'فایل‌هایی مثل package.json، index.html، vercel.json یا .env.example را انتخاب کنید. هیچ فایلی به سرور ارسال نمی‌شود.'
                    : 'Select package.json, index.html, vercel.json, or .env.example. Files are inspected privately inside your browser.'}
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={handleLocalFilesSelected}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <FolderUp className="w-4 h-4" />
                  <span>{isFa ? 'انتخاب فایل‌های پروژه' : 'Choose Project Files'}</span>
                </button>
              </div>
              {project.rootFiles.length > 0 && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                  {isFa
                    ? `${project.rootFiles.length} فایل پروژه بارگذاری و شناسایی شد.`
                    : `${project.rootFiles.length} project file(s) loaded and scanned.`}
                </p>
              )}
            </div>
          </div>

          {inspectError && (
            <div className="p-3.5 rounded-lg border border-rose-300 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200">
              {inspectError}
            </div>
          )}
          {inspectSuccess && (
            <div className="p-3.5 rounded-lg border border-emerald-300 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-800 dark:text-emerald-200">
              {inspectSuccess}
            </div>
          )}
        </section>
      )}

      {/* STEP 2: Preflight Check */}
      {project.currentStep === 2 && (
        <section className="space-y-5">
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="font-semibold text-rose-700 dark:text-rose-400 tabular-nums">
                {criticalCount} {isFa ? 'خطای مهم' : 'Critical'}
              </span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
              <span className="font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                {warningCount} {isFa ? 'هشدار' : 'Warnings'}
              </span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
              <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {passCount} {isFa ? 'تاییدشده' : 'Passed'}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleRerunCheck}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isFa ? 'بررسی دوباره' : 'Re-scan'}</span>
              </button>
              <button
                onClick={onOpenTroubleshooter}
                className="px-3.5 py-2 text-xs font-medium rounded-lg text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
              >
                {isFa ? 'باز کردن عیب‌یاب لاگ' : 'Open Log Troubleshooter'}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {findings.map((finding) => {
              const Icon =
                finding.severity === 'critical'
                  ? XCircle
                  : finding.severity === 'warning'
                    ? AlertTriangle
                    : CheckCircle2;
              const tone =
                finding.severity === 'critical'
                  ? 'border-rose-300 dark:border-rose-900/70 bg-white dark:bg-slate-900'
                  : finding.severity === 'warning'
                    ? 'border-amber-300 dark:border-amber-900/70 bg-white dark:bg-slate-900'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900';
              const iconTone =
                finding.severity === 'critical'
                  ? 'text-rose-600 dark:text-rose-400'
                  : finding.severity === 'warning'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400';

              return (
                <article
                  key={finding.id}
                  className={`p-4 rounded-xl border ${tone} flex flex-col sm:flex-row sm:items-start justify-between gap-4`}
                >
                  <div className="flex items-start gap-3">
                    <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconTone}`} />
                    <div className="space-y-1 text-xs">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                        {finding.title[locale]}
                      </h3>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                        {finding.detail[locale]}
                      </p>
                      {finding.severity !== 'pass' && (
                        <p className="text-slate-800 dark:text-slate-200 font-medium leading-relaxed pt-0.5">
                          {isFa ? 'راه‌حل: ' : 'Fix: '}
                          {finding.fix[locale]}
                        </p>
                      )}
                    </div>
                  </div>
                  {finding.autoFixKey && criticalCount === 0 && (
                    <button
                      onClick={() => goToStep(step3Passed ? 4 : 3)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer self-start"
                    >
                      {step3Passed
                        ? isFa
                          ? 'ساخت خودکار در مرحله ۴'
                          : 'Auto-generate in Step 4'
                        : isFa
                          ? 'ادامه به مرحله ۳'
                          : 'Continue to Step 3'}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* STEP 3: Environment Variables & Safety */}
      {project.currentStep === 3 && (
        <section className="space-y-5">
          <div className="p-4 rounded-xl border border-sky-200 dark:border-sky-900/70 bg-sky-50/70 dark:bg-sky-950/30 text-xs text-slate-700 dark:text-slate-200 leading-relaxed space-y-2">
            <p className="font-semibold text-sm text-slate-900 dark:text-slate-50">
              {isFa ? '🎓 اول: متغیر محیطی اصلاً چیست؟' : '🎓 First: What is an environment variable?'}
            </p>
            <p>
              {isFa
                ? 'تصور کنید سایت شما یک کارمند است و یک برگه یادداشت روی میزش دارد: «آدرس سایت این است، رمز دیتابیس آن است». برنامه‌نویس‌ها این یادداشت‌ها را داخل کد نمی‌نویسند، بلکه جداگانه به برنامه می‌دهند تا اگر روزی تغییر کنند، لازم نباشد کد را دست بزنند. به همین یادداشت‌ها «متغیر محیطی» می‌گویند.'
                : 'Think of your site as an employee with a sticky note on the desk: “here is the site URL, here is the database password”. Developers keep these notes out of the code so they can change them later without touching the code. These notes are called environment variables.'}
            </p>
            <p>
              {isFa
                ? 'این جدول فقط یک «لیست چک» است — شما اینجا چیزی را وارد یا نصب نمی‌کنید! اگر پروژه‌تان از سوپابیس یا دیتابیس استفاده نمی‌کند، می‌توانید بدون نگرانی تیک «بررسی کردم» را بزنید و رد شوید. اگر بعداً لازم شد، در پنل ورسل هم می‌توان اضافه‌شان کرد.'
                : 'This table is just a checklist — you don’t enter or install anything here! If your project doesn’t use Supabase or a database, you can confidently tick the review box below and continue. You can always add them later in the Vercel dashboard.'}
            </p>
            <p>
              {isFa
                ? 'معنی سه ستون تیک: «لوکال» یعنی روی کامپیوتر خودتان، «پیش‌نمایش» یعنی نسخه آزمایشی ورسل، و «اصلی» یعنی سایت نهایی که بازدیدکنندگان می‌بینند.'
                : 'The three tick columns: “Local” = your own computer, “Preview” = Vercel’s test version, and “Prod” = the final site visitors see.'}
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-300 leading-relaxed flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 shrink-0 text-sky-600 dark:text-sky-400 mt-0.5" />
            <p>
              {isFa
                ? 'نکته امنیتی ساده: متغیرهای عمومی (مثل آدرس سایت یا کلید عمومی سوپابیس) با پیشوند VITE_ یا NEXT_PUBLIC_ شروع می‌شوند. کلیدهای حساس مثل SERVICE_ROLE یا رمز دیتابیس هرگز نباید این پیشوند را داشته باشند.'
                : 'Beginner rule: Public values safe for visitors start with VITE_ or NEXT_PUBLIC_. Privileged secrets like SERVICE_ROLE or database passwords must NEVER use those prefixes.'}
            </p>
          </div>

          <form
            onSubmit={handleAddEnvVar}
            className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                dir="ltr"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="KEY_NAME"
                className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <select
                value={newScope}
                onChange={(e) => setNewScope(e.target.value as EnvScope)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="public">{isFa ? 'عمومی (مرورگر)' : 'Public (Client)'}</option>
                <option value="server">{isFa ? 'فقط سرور' : 'Server-only'}</option>
              </select>
              <input
                type="text"
                dir="ltr"
                value={newExample}
                onChange={(e) => setNewExample(e.target.value)}
                placeholder="example value"
                className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isFa ? 'افزودن متغیر' : 'Add variable'}</span>
              </button>
            </div>
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder={isFa ? 'توضیح کوتاه (اختیاری)' : 'Short note (optional)'}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            {isPublicKeyViolation(newKey) && (
              <p className="text-xs font-medium text-rose-700 dark:text-rose-400">
                {isFa
                  ? 'هشدار: این نام شبیه یک کلید محرمانه است و نباید پیشوند عمومی داشته باشد!'
                  : 'Warning: This key looks privileged and must not use a public prefix.'}
              </p>
            )}
            {envError && <p className="text-xs text-rose-600 dark:text-rose-400">{envError}</p>}
          </form>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-50">
                {isFa ? 'لیست متغیرها در سه محیط' : 'Environment variables across stages'}
              </span>
              <button
                onClick={() => downloadTextFile('.env.example', generateEnvTemplate(project.envVars))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isFa ? 'دانلود قالب env' : 'Download .env.example'}</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-start">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/30 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 text-start font-medium">{isFa ? 'کلید' : 'Key'}</th>
                    <th className="py-2.5 px-3 text-start font-medium">{isFa ? 'سطح' : 'Scope'}</th>
                    <th className="py-2.5 px-3 text-center font-medium">{isFa ? 'لوکال' : 'Local'}</th>
                    <th className="py-2.5 px-3 text-center font-medium">{isFa ? 'پیش‌نمایش' : 'Preview'}</th>
                    <th className="py-2.5 px-3 text-center font-medium">{isFa ? 'اصلی' : 'Prod'}</th>
                    <th className="py-2.5 px-4 text-end font-medium">{isFa ? 'حذف' : 'Remove'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                  {project.envVars.map((v) => {
                    const leak = isPublicKeyViolation(v.key);
                    return (
                      <tr key={v.id}>
                        <td className="py-3 px-4">
                          <div className="font-mono font-medium text-slate-900 dark:text-slate-100" dir="ltr">
                            {v.key}
                          </div>
                          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                            {v.description[locale]}
                          </p>
                          {leak && (
                            <p className="text-[11px] font-medium text-rose-700 dark:text-rose-400 mt-0.5">
                              {isFa ? 'خطر افشای کلید در مرورگر' : 'Client leak risk'}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-600 dark:text-slate-400">
                          {v.scope === 'server'
                            ? isFa
                              ? 'فقط سرور'
                              : 'Server-only'
                            : isFa
                              ? 'عمومی'
                              : 'Public'}
                        </td>
                        {(['local', 'preview', 'production'] as DeploymentEnv[]).map((env) => (
                          <td key={env} className="py-3 px-3 text-center">
                            <button
                              type="button"
                              aria-pressed={v.environments[env]}
                              onClick={() => handleToggleEnvFlag(v.id, env)}
                              className={`inline-flex items-center justify-center w-7 h-7 rounded-md border cursor-pointer ${
                                v.environments[env]
                                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                                  : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-300 dark:text-slate-700'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        ))}
                        <td className="py-3 px-4 text-end">
                          <button
                            type="button"
                            onClick={() => handleRemoveEnvVar(v.id)}
                            aria-label={`Remove ${v.key}`}
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {unconfiguredRequiredProd.length > 0 && envLeakCount === 0 && (
            <label className="flex items-start gap-2.5 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(project.envReviewed)}
                onChange={(e) =>
                  onUpdateProject({
                    envReviewed: e.target.checked,
                    updatedAt: new Date().toISOString(),
                  })
                }
                className="mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span className="leading-relaxed">
                {isFa
                  ? 'تایید می‌کنم متغیرهای ضروری را بررسی کرده‌ام و هنگام انتشار در پنل ورسل تنظیم خواهم کرد.'
                  : 'I have reviewed the required environment variables and will configure them in Vercel before going live.'}
              </span>
            </label>
          )}
        </section>
      )}

      {/* STEP 4: Ready-to-Deploy ZIP Bundle */}
      {project.currentStep === 4 && (
        <section className="space-y-5">
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5 text-xs">
              <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={project.includeCi}
                  onChange={(e) =>
                    onUpdateProject({
                      includeCi: e.target.checked,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span>{isFa ? 'افزودن پایپ‌لاین گیت‌هاب (CI)' : 'Include GitHub Actions CI'}</span>
              </label>

              <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={project.includeSupabase}
                  onChange={(e) =>
                    onUpdateProject({
                      includeSupabase: e.target.checked,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span>
                  {isFa ? 'افزودن مایگریشن Supabase و RLS' : 'Include Supabase SQL & RLS'}
                </span>
              </label>
            </div>

            <button
              onClick={handleDownloadZip}
              disabled={zipBusy}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 disabled:opacity-60 transition-colors shrink-0 cursor-pointer"
            >
              {zipBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {isFa
                  ? `دانلود پکیج کامل ZIP (${bundleFiles.length} فایل)`
                  : `Download Full ZIP Bundle (${bundleFiles.length} files)`}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-4 space-y-1.5">
              {bundleFiles.map((file) => {
                const active = file.path === activeBundleFile.path;
                return (
                  <button
                    key={file.path}
                    onClick={() => setSelectedBundlePath(file.path)}
                    dir="ltr"
                    className={`w-full text-start px-3.5 py-2.5 rounded-lg border font-mono text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-900 border-sky-500 text-slate-900 dark:text-slate-50 font-medium'
                        : 'bg-white/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-900'
                    }`}
                  >
                    {file.path}
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800 bg-slate-900">
                <span className="font-mono text-xs text-slate-300" dir="ltr">
                  {activeBundleFile.path}
                </span>
                <button
                  onClick={() =>
                    handleCopyBundleFile(activeBundleFile.path, activeBundleFile.content)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-md border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  {copiedPath === activeBundleFile.path ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedPath === activeBundleFile.path
                      ? isFa
                        ? 'کپی شد'
                        : 'Copied'
                      : isFa
                        ? 'کپی فایل'
                        : 'Copy file'}
                  </span>
                </button>
              </div>
              <pre
                className="p-4 text-xs font-mono leading-relaxed text-slate-200 overflow-x-auto max-h-[420px]"
                dir="ltr"
              >
                <code>{activeBundleFile.content}</code>
              </pre>
            </div>
          </div>
        </section>
      )}

      {/* STEP 5: Deploy & Verify Live URL */}
      {project.currentStep === 5 && (
        <section className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Beginner guide: what you'll see on Vercel */}
            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col gap-4 lg:col-span-2">
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  {isFa ? '🎓 راهنمای کامل: در سایت ورسل چه می‌بینید؟' : '🎓 Full Guide: What You Will See on Vercel'}
                </h2>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {isFa
                    ? 'بعد از زدن دکمه دیپلوی، ورسل چند صفحه نشان می‌دهد. دقیقاً بدانید در هر صفحه چه کاری (و چه کاری نه!) باید انجام دهید:'
                    : 'After clicking Deploy, Vercel shows a few screens. Know exactly what to do (and what NOT to do) on each one:'}
                </p>
              </div>
              <ol className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {[
                  {
                    title: isFa ? '۱. صفحه ورود (Sign Up)' : '1. Login Screen',
                    body: isFa
                      ? 'روی «Continue with GitHub» بزنید و با حساب گیت‌هاب خود وارد شوید. اجازه دسترسی گیت‌هاب را تایید کنید. بدون کارت بانکی!'
                      : 'Click “Continue with GitHub” and sign in with your GitHub account. Approve the access request. No credit card needed!',
                  },
                  {
                    title: isFa ? '۲. صفحه تنظیمات (Configure)' : '2. Configure Screen',
                    body: isFa
                      ? 'نام پروژه و نوع فریم‌ورک از قبل پر شده است. متغیرهای محیطی را خالی بگذارید و هیچ تنظیمی را تغییر ندهید — فقط به پایین بروید.'
                      : 'Project name and framework are pre-filled. Leave environment variables empty and change nothing — just scroll down.',
                  },
                  {
                    title: isFa ? '۳. صفحه ساخت (Build Logs)' : '3. Build Logs Screen',
                    body: isFa
                      ? '۱ تا ۲ دقیقه صبر کنید. ورسل خودش کد را می‌سازد. اگر «Congratulations!» دیدید یعنی موفق شده. نگران متن‌های انگلیسی نباشید!'
                      : 'Wait 1–2 minutes. Vercel builds the code itself. “Congratulations!” means success. Don’t worry about the English text!',
                  },
                  {
                    title: isFa ? '۴. صفحه نتیجه (Dashboard)' : '4. Dashboard Screen',
                    body: isFa
                      ? 'دکمه «Continue to Dashboard» را بزنید. آدرس سایت شما (مثل deploygate.vercel.app) بالای صفحه است — روی Visit بزنید تا سایتتان باز شود!'
                      : 'Click “Continue to Dashboard”. Your site URL (like deploygate.vercel.app) is at the top — click Visit to open your site!',
                  },
                ].map((s) => (
                  <li
                    key={s.title}
                    className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-1.5 list-none"
                  >
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">{s.title}</p>
                    <p className="leading-relaxed text-slate-600 dark:text-slate-400">{s.body}</p>
                  </li>
                ))}
              </ol>
              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-500 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {isFa
                    ? 'پلن رایگان Hobby ورسل برای سایت‌های شخصی کافی است: بدون کارت بانکی، با دامنه رایگان vercel.app و محدودیت سخاوتمندانه.'
                    : 'Vercel’s free Hobby plan is enough for personal sites: no credit card, a free vercel.app domain, and generous limits.'}
                </span>
              </p>
            </div>

            {/* One-Click Import to Vercel */}
            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col gap-4">
              <div className="space-y-2">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  {isFa ? '۱. انتشار با یک کلیک در ورسل' : '1. One-Click Launch on Vercel'}
                </h2>
                {isGithubRepo ? (
                  <ol className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 space-y-1.5 list-decimal ps-4">
                    <li>
                      {isFa
                        ? 'روی دکمه «دیپلوی کن» بزنید — صفحه رسمی ورسل در تب جدید باز می‌شود.'
                        : 'Click the Deploy button — Vercel’s official screen opens in a new tab.'}
                    </li>
                    <li>
                      {isFa
                        ? 'اگر از قبل حساب ندارید، با گیت‌هاب یک حساب رایگان بسازید (چند ثانیه بیشتر طول نمی‌کشد).'
                        : 'If you don’t have an account yet, sign up for free with GitHub (takes seconds).'}
                    </li>
                    <li>
                      {isFa
                        ? 'همه‌چیز از قبل پر شده است؛ فقط دکمه «Deploy» را بزنید و ۱ تا ۲ دقیقه صبر کنید.'
                        : 'Everything is pre-filled; just click “Deploy” and wait 1–2 minutes.'}
                    </li>
                    <li>
                      {isFa
                        ? 'لینک سایت آماده‌ی شما نمایش داده می‌شود — آن را در کادر پایین صفحه تست کنید.'
                        : 'Your live URL appears — test it in the form below.'}
                    </li>
                  </ol>
                ) : (
                  <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 space-y-2">
                    <p>
                      {isFa
                        ? 'برای دیپلوی رایگان، اول کدهای پروژه باید روی گیت‌هاب باشند. اگر مخزن ندارید:'
                        : 'To deploy for free, your code must first be on GitHub. If you don’t have a repository yet:'}
                    </p>
                    <ol className="space-y-1.5 list-decimal ps-4">
                      <li>
                        {isFa ? 'در گیت‌هاب یک مخزن جدید عمومی بسازید: ' : 'Create a new public repository on GitHub: '}
                        <a
                          href="https://github.com/new"
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-sky-700 dark:text-sky-400 hover:underline"
                        >
                          github.com/new
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </li>
                      <li>
                        {isFa
                          ? 'فایل‌های پکیج ZIP مرحله ۴ را داخل مخزن آپلود کنید (Upload files).'
                          : 'Upload the ZIP bundle files from Step 4 into the repo (Upload files).'}
                      </li>
                      <li>
                        {isFa
                          ? 'لینک مخزن را در مرحله ۱ وارد و بررسی کنید، سپس به همین مرحله برگردید.'
                          : 'Paste the repo URL in Step 1, inspect it, then return here.'}
                      </li>
                    </ol>
                  </div>
                )}
              </div>
              {isGithubRepo && (
                <>
                  <a
                    href={vercelImportUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() =>
                      onLogHistory({
                        method: 'vercel-import',
                        status: 'success',
                        summary: {
                          en: 'Opened official Vercel import flow',
                          fa: 'صفحه ایمپورت رسمی ورسل باز شد',
                        },
                      })
                    }
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors w-fit"
                  >
                    <Rocket className="w-4 h-4" />
                    <span>{isFa ? 'دیپلوی کن — رایگان روی ورسل' : 'Deploy Now — Free on Vercel'}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-500">
                    {isFa
                      ? 'پلن Hobby ورسل برای سایت‌های شخصی کاملاً رایگان است و نیازی به کارت بانکی ندارد.'
                      : 'Vercel’s Hobby plan is completely free for personal sites and requires no credit card.'}
                  </p>
                </>
              )}
            </div>

            {/* Real Deploy Hook Trigger */}
            <form
              onSubmit={handleTriggerDeployHook}
              className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
            >
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  {isFa ? '۲. اجرای واقعی دیپلوی (Deploy Hook)' : '2. Trigger Real Rebuild (Deploy Hook)'}
                </h2>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {isFa
                    ? 'در پنل ورسل از مسیر Settings → Git → Deploy Hooks یک لینک بسازید و این‌جا قرار دهید. این لینک فقط در حافظه موقت صفحه می‌ماند و ذخیره نمی‌شود.'
                    : 'Create a Deploy Hook in Vercel → Settings → Git → Deploy Hooks. It is kept only in memory for this session and never saved or exported.'}
                </p>
              </div>
              <input
                type="url"
                dir="ltr"
                value={deployHookUrl}
                onChange={(e) => setDeployHookUrl(e.target.value)}
                placeholder="https://api.vercel.com/v1/integrations/deploy/..."
                className="w-full px-3.5 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                disabled={triggering || !deployHookUrl.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {triggering && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {triggering
                    ? isFa
                      ? 'در حال ارسال…'
                      : 'Triggering…'
                    : isFa
                      ? 'شروع دیپلوی واقعی روی ورسل'
                      : 'Trigger Real Vercel Deploy'}
                </span>
              </button>
              {triggerResult && (
                <p
                  className={`text-xs font-medium ${
                    triggerResult.ok
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {triggerResult.message}
                  {triggerResult.jobId ? ` · ${triggerResult.jobId}` : ''}
                </p>
              )}
            </form>
          </div>

          {/* Live URL Health Check */}
          <form
            onSubmit={handleCheckLiveUrl}
            className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                {isFa ? '۳. بررسی زنده آدرس منتشرشده' : '3. Verify Your Live Deployed Site'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {isFa
                  ? 'آدرس سایتتان را وارد کنید تا در دسترس بودن، سرعت پاسخ، HTTPS و هدرهای امنیتی بررسی شوند.'
                  : 'Enter your deployed HTTPS URL to verify reachability, latency, TLS, and security headers.'}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                dir="ltr"
                value={checkUrlInput}
                onChange={(e) => setCheckUrlInput(e.target.value)}
                placeholder="https://my-site.vercel.app"
                className="flex-1 px-3.5 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                disabled={checkingUrl || !checkUrlInput.trim()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                {checkingUrl ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Globe className="w-3.5 h-3.5" />
                )}
                <span>{isFa ? 'بررسی آدرس' : 'Check Live URL'}</span>
              </button>
            </div>

            {urlError && (
              <p className="text-xs text-rose-700 dark:text-rose-400 font-medium">{urlError}</p>
            )}

            {urlResult && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-0.5">
                  <p className="text-slate-500 dark:text-slate-400">HTTP</p>
                  <p
                    className={`text-sm font-semibold tabular-nums ${
                      urlResult.reachable
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {urlResult.httpStatus}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-0.5">
                  <p className="text-slate-500 dark:text-slate-400">
                    {isFa ? 'زمان پاسخ' : 'Latency'}
                  </p>
                  <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {urlResult.latencyMs} ms
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-0.5">
                  <p className="text-slate-500 dark:text-slate-400">X-Frame-Options</p>
                  <p className="text-xs font-mono text-slate-900 dark:text-slate-100">
                    {urlResult.headers.xFrameOptions ?? (isFa ? 'تنظیم نشده' : 'Not set')}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-0.5">
                  <p className="text-slate-500 dark:text-slate-400">X-Content-Type-Options</p>
                  <p className="text-xs font-mono text-slate-900 dark:text-slate-100">
                    {urlResult.headers.xContentTypeOptions ?? (isFa ? 'تنظیم نشده' : 'Not set')}
                  </p>
                </div>
              </div>
            )}
          </form>
        </section>
      )}

      {/* Inline Requirement Blocker Banner */}
      {project.currentStep < 5 && currentStepBlocker && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-3.5 rounded-xl border border-amber-300 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 leading-relaxed"
        >
          <Lock className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{currentStepBlocker}</span>
        </div>
      )}

      {/* Wizard Bottom Navigation */}
      <footer className="flex items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
        <button
          onClick={() => goToStep(project.currentStep - 1)}
          disabled={project.currentStep === 1}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <PrevIcon className="w-3.5 h-3.5" />
          <span>{isFa ? 'مرحله قبل' : 'Previous'}</span>
        </button>

        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {isFa ? `مرحله ${project.currentStep} از ۵` : `Step ${project.currentStep} of 5`}
        </span>

        <button
          onClick={() => goToStep(project.currentStep + 1)}
          disabled={!canAdvance}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <span>{isFa ? 'مرحله بعد' : 'Next step'}</span>
          <NextIcon className="w-3.5 h-3.5" />
        </button>
      </footer>
    </div>
  );
}
