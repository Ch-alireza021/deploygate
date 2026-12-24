import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { FrameworkType } from '../lib/projectAnalyzer';
import { downloadTextFile } from '../lib/exportUtils';
import type { DeployHistoryEntry, Locale, ProjectRecord } from '../types/deployment';

interface ProjectsHubViewProps {
  locale: Locale;
  projects: ProjectRecord[];
  activeProjectId: string;
  history: DeployHistoryEntry[];
  onOpenProject: (id: string, step?: number) => void;
  onCreateProject: () => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onImportBackup: (data: { projects: ProjectRecord[]; history: DeployHistoryEntry[] }) => void;
}

const frameworkLabels: Record<FrameworkType, { en: string; fa: string }> = {
  html: { en: 'Static HTML', fa: 'HTML ساده' },
  vite: { en: 'React + Vite', fa: 'React + Vite' },
  nextjs: { en: 'Next.js', fa: 'Next.js' },
};

const methodLabels: Record<DeployHistoryEntry['method'], { en: string; fa: string }> = {
  zip: { en: 'ZIP Bundle', fa: 'دانلود پکیج ZIP' },
  'vercel-import': { en: 'Vercel Import', fa: 'ایمپورت ورسل' },
  'deploy-hook': { en: 'Deploy Hook', fa: 'تریگر دیپلوی واقعی' },
  'url-check': { en: 'URL Check', fa: 'بررسی سایت زنده' },
  inspect: { en: 'Preflight Scan', fa: 'بررسی پیش از انتشار' },
};

export function ProjectsHubView({
  locale,
  projects,
  activeProjectId,
  history,
  onOpenProject,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
  onImportBackup,
}: ProjectsHubViewProps) {
  const isFa = locale === 'fa';
  const ArrowIcon = isFa ? ArrowLeft : ArrowRight;
  const [search, setSearch] = useState('');
  const [fwFilter, setFwFilter] = useState<'all' | FrameworkType>('all');
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (fwFilter !== 'all' && p.framework !== fwFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.repoUrl.toLowerCase().includes(q) ||
        p.productionUrl.toLowerCase().includes(q)
      );
    });
  }, [projects, search, fwFilter]);

  const recentHistory = history.slice(0, 8);

  const handleExportBackup = () => {
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), projects, history }, null, 2);
    downloadTextFile('deploygate-projects-backup.json', payload, 'application/json');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        projects?: ProjectRecord[];
        history?: DeployHistoryEntry[];
      };
      if (!Array.isArray(parsed.projects)) {
        setImportError(
          isFa ? 'فرمت فایل پشتیبان نامعتبر است.' : 'Invalid backup file format.',
        );
        return;
      }
      onImportBackup({
        projects: parsed.projects,
        history: Array.isArray(parsed.history) ? parsed.history : [],
      });
    } catch {
      setImportError(
        isFa ? 'خواندن فایل JSON ناموفق بود.' : 'Could not parse JSON backup file.',
      );
    } finally {
      e.target.value = '';
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(isFa ? 'fa-IR' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso.slice(0, 10);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Header */}
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="max-w-2xl space-y-2">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            {isFa ? 'پروژه‌های من و شروع دیپلوی' : 'My Projects & Launch Hub'}
          </h1>
          <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
            {isFa
              ? 'بدون نیاز به دانش فنی پیچیده، پروژه HTML، React یا Next.js خود را قدم‌به‌قدم بررسی، بسته‌بندی و روی ورسل منتشر کنید. تمام پروژه‌ها رایگان روی مرورگر شما ذخیره می‌شوند.'
              : 'Inspect, package, and deploy your Static HTML, React/Vite, or Next.js site to Vercel step by step. All projects and history stay saved locally in your browser for free.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={handleExportBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isFa ? 'پشتیبان JSON' : 'Export Backup'}</span>
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{isFa ? 'بازیابی فایل' : 'Import Backup'}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            onClick={onCreateProject}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isFa ? 'شروع دیپلوی جدید' : 'Start New Deployment'}</span>
          </button>
        </div>
      </header>

      {importError && (
        <div
          role="alert"
          className="p-3.5 rounded-lg border border-rose-300 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200"
        >
          {importError}
        </div>
      )}

      {/* Compact Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isFa ? 'تعداد پروژه‌های ذخیره‌شده' : 'Saved projects'}
          </p>
          <p className="text-3xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {projects.length}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isFa ? 'بررسی و دیپلوی‌های ثبت‌شده' : 'History actions recorded'}
          </p>
          <p className="text-3xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {history.length}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isFa ? 'پروژه‌های دارای لینک زنده' : 'Projects with live URL'}
          </p>
          <p className="text-3xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {projects.filter((p) => p.productionUrl.trim().length > 0).length}
          </p>
        </div>
      </section>

      {/* Search & Framework Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isFa ? 'جستجوی نام پروژه یا لینک گیت‌هاب…' : 'Search project name or repo URL…'
            }
            className="w-full ps-9 pe-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 w-fit">
          {(['all', 'html', 'vite', 'nextjs'] as const).map((fw) => {
            const active = fwFilter === fw;
            return (
              <button
                key={fw}
                onClick={() => setFwFilter(fw)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {fw === 'all' ? (isFa ? 'همه' : 'All') : frameworkLabels[fw][locale]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Projects Grid + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-8 space-y-4">
          {filtered.length === 0 ? (
            <div className="p-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isFa ? 'پروژه‌ای یافت نشد' : 'No matching projects'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isFa
                  ? 'یک پروژه جدید بسازید یا فیلتر جستجو را پاک کنید.'
                  : 'Create a new deployment project or clear your current filter.'}
              </p>
              <button
                onClick={onCreateProject}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isFa ? 'ساخت پروژه جدید' : 'Create Project'}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((project) => {
                const isActive = project.id === activeProjectId;
                const progress = Math.round((project.currentStep / 5) * 100);
                return (
                  <article
                    key={project.id}
                    className={`p-5 rounded-xl bg-white dark:bg-slate-900 border flex flex-col justify-between gap-4 transition-colors ${
                      isActive
                        ? 'border-sky-500 dark:border-sky-500'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 truncate">
                            {project.name}
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {frameworkLabels[project.framework][locale]}
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {isFa
                                ? `مرحله ${project.currentStep} از ۵`
                                : `Step ${project.currentStep} of 5`}
                            </span>
                            {project.lastCheckedAt && (
                              <>
                                <span className="mx-1.5" aria-hidden="true">·</span>
                                <span
                                  className={
                                    project.lastCriticalCount > 0
                                      ? 'text-rose-700 dark:text-rose-400 font-medium'
                                      : 'text-emerald-700 dark:text-emerald-400 font-medium'
                                  }
                                >
                                  {project.lastCriticalCount > 0
                                    ? isFa
                                      ? `${project.lastCriticalCount} خطای مهم`
                                      : `${project.lastCriticalCount} critical`
                                    : isFa
                                      ? 'آماده'
                                      : 'Ready'}
                                </span>
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => onDuplicateProject(project.id)}
                            title={isFa ? 'کپی پروژه' : 'Duplicate project'}
                            aria-label={isFa ? 'کپی پروژه' : 'Duplicate project'}
                            className="p-1.5 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {projects.length > 1 && (
                            <button
                              onClick={() => onDeleteProject(project.id)}
                              title={isFa ? 'حذف پروژه' : 'Delete project'}
                              aria-label={isFa ? 'حذف پروژه' : 'Delete project'}
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-sky-600 dark:bg-sky-400 transition-all duration-300"
                          style={{ width: `${progress}%` }}
                        />
                      </div>

                      {(project.repoUrl || project.productionUrl) && (
                        <div className="space-y-1 text-xs font-mono text-slate-500 dark:text-slate-400" dir="ltr">
                          {project.repoUrl && <p className="truncate">{project.repoUrl}</p>}
                          {project.productionUrl && /^https?:\/\//i.test(project.productionUrl) && (
                            <a
                              href={project.productionUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400 hover:underline max-w-full"
                            >
                              <span className="truncate">{project.productionUrl}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatDate(project.updatedAt)}
                      </span>
                      <button
                        onClick={() => onOpenProject(project.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      >
                        <span>{isFa ? 'ادامه دیپلوی' : 'Open Wizard'}</span>
                        <ArrowIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Deployment History Panel */}
        <aside className="xl:col-span-4 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              {isFa ? 'تاریخچه فعالیت و دیپلوی‌ها' : 'Deployment History'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isFa
                ? 'تمامی بررسی‌ها، دانلودها و تریگرهای واقعی ثبت می‌شوند.'
                : 'Preflight scans, downloads, and deploy triggers are logged here.'}
            </p>
          </div>

          {recentHistory.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              {isFa
                ? 'هنوز فعالیتی ثبت نشده است. ویزارد را شروع کنید.'
                : 'No activity yet. Run a scan or download a bundle inside the Launch Wizard.'}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {recentHistory.map((entry) => {
                const proj = projects.find((p) => p.id === entry.projectId);
                return (
                  <li key={entry.id} className="py-3 first:pt-0 last:pb-0 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {proj?.name ?? (isFa ? 'پروژه حذف‌شده' : 'Deleted project')}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 shrink-0 font-medium ${
                          entry.status === 'success'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : entry.status === 'failed'
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {entry.status === 'success' && <CheckCircle2 className="w-3 h-3" />}
                        <span>{methodLabels[entry.method][locale]}</span>
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      {entry.summary[locale]}
                    </p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {formatDate(entry.timestamp)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
