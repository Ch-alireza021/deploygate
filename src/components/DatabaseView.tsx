import { AlertTriangle, Check, Copy, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { RISKY_SQL_SAMPLE, RLS_POLICIES, SAFE_SQL_SAMPLE } from '../data/deploymentData';
import { getTranslations } from '../i18n/translations';
import { copyToClipboard } from '../lib/exportUtils';
import type { DeploymentEnv, Locale, MigrationRecord } from '../types/deployment';

interface DatabaseViewProps {
  locale: Locale;
  migrations: MigrationRecord[];
  onToggleMigrationApplied: (id: string, env: DeploymentEnv) => void;
}

interface SqlFinding {
  id: string;
  severity: 'high' | 'medium';
  message: { en: string; fa: string };
}

function scanMigrationSql(sql: string): SqlFinding[] {
  const findings: SqlFinding[] = [];
  const normalized = sql.toLowerCase();

  if (/\bdrop\s+table\b/.test(normalized)) {
    findings.push({
      id: 'drop-table',
      severity: 'high',
      message: {
        en: 'Contains DROP TABLE — destructive operation requires explicit review and verified backup.',
        fa: 'حاوی DROP TABLE است — عملیات مخرب نیازمند بازبینی صریح و بکاپ تاییدشده است.',
      },
    });
  }
  if (/\btruncate\s+table\b|\btruncate\b/.test(normalized)) {
    findings.push({
      id: 'truncate',
      severity: 'high',
      message: {
        en: 'Contains TRUNCATE — permanently deletes all rows without row-level undo.',
        fa: 'حاوی TRUNCATE است — تمام ردیف‌ها را بدون امکان بازگشت حذف می‌کند.',
      },
    });
  }
  if (/\balter\s+table\b[\s\S]*?\bdrop\s+column\b/.test(normalized)) {
    findings.push({
      id: 'drop-col',
      severity: 'high',
      message: {
        en: 'Contains ALTER TABLE ... DROP COLUMN — may break running Vercel deployments during rollout.',
        fa: 'حاوی DROP COLUMN است — ممکن است باعث خطا در نسخه‌های در حال اجرای ورسل شود.',
      },
    });
  }
  if (/\bdisable\s+row\s+level\s+security\b/.test(normalized)) {
    findings.push({
      id: 'disable-rls',
      severity: 'high',
      message: {
        en: 'Disables Row Level Security (RLS) — exposes table data to unauthorized client queries.',
        fa: 'امنیت سطح ردیف (RLS) را غیرفعال می‌کند و خطر دسترسی غیرمجاز دارد.',
      },
    });
  }
  if (/\bcreate\s+table\b/.test(normalized) && !/\benable\s+row\s+level\s+security\b/.test(normalized)) {
    findings.push({
      id: 'missing-rls',
      severity: 'medium',
      message: {
        en: 'CREATE TABLE found without ENABLE ROW LEVEL SECURITY in the same migration.',
        fa: 'دستور CREATE TABLE بدون فعال‌سازی ENABLE ROW LEVEL SECURITY یافت شد.',
      },
    });
  }
  if (/\busing\s*\(\s*true\s*\)/.test(normalized)) {
    findings.push({
      id: 'using-true',
      severity: 'medium',
      message: {
        en: 'Policy uses USING (true) — confirm public unrestricted read/write access is intentional.',
        fa: 'سیاست از USING (true) استفاده می‌کند — مطمئن شوید دسترسی عمومی عمدی است.',
      },
    });
  }

  return findings;
}

export function DatabaseView({
  locale,
  migrations,
  onToggleMigrationApplied,
}: DatabaseViewProps) {
  const t = getTranslations(locale);
  const [tab, setTab] = useState<'migrations' | 'rls' | 'scanner'>('migrations');
  const [copiedMigId, setCopiedMigId] = useState<string | null>(null);
  const [sqlInput, setSqlInput] = useState(SAFE_SQL_SAMPLE);

  const findings = useMemo(() => scanMigrationSql(sqlInput), [sqlInput]);

  const handleCopySql = async (mig: MigrationRecord) => {
    const ok = await copyToClipboard(mig.sql);
    if (ok) {
      setCopiedMigId(mig.id);
      setTimeout(() => setCopiedMigId(null), 1800);
    }
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6 max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          {t.database.title}
        </h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {t.database.subtitle}
        </p>
      </header>

      {/* Safe migration policy note */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-300 leading-relaxed flex items-start gap-3">
        <ShieldCheck className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400 mt-0.5" />
        <span>{t.database.safeRuleNote}</span>
      </div>

      {/* Tabs */}
      <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80">
        {(
          [
            ['migrations', t.database.tabMigrations],
            ['rls', t.database.tabRls],
            ['scanner', t.database.tabScanner],
          ] as const
        ).map(([id, label]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Migrations Tab */}
      {tab === 'migrations' && (
        <div className="space-y-4">
          {migrations.map((mig) => (
            <article
              key={mig.id}
              className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
            >
              <div className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100" dir="ltr">
                      {mig.filename}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span className="tabular-nums text-slate-500 dark:text-slate-400">
                      {mig.createdAt}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span
                      className={
                        mig.hasRls
                          ? 'font-medium text-emerald-700 dark:text-emerald-400'
                          : 'font-medium text-rose-700 dark:text-rose-400'
                      }
                    >
                      {mig.hasRls ? t.database.rlsEnabled : t.database.rlsMissing}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 max-w-2xl">
                    {mig.summary[locale]}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {(['local', 'preview', 'production'] as DeploymentEnv[]).map((env) => {
                    const applied = mig.appliedOn[env];
                    return (
                      <button
                        key={env}
                        onClick={() => onToggleMigrationApplied(mig.id, env)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          applied
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                            : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-600'
                        }`}
                      >
                        {applied && <Check className="w-3.5 h-3.5" />}
                        <span>{t.envNames[env]}</span>
                      </button>
                    );
                  })}
                  <button
                    onClick={() => handleCopySql(mig)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    {copiedMigId === mig.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedMigId === mig.id ? t.database.copied : t.database.copySql}</span>
                  </button>
                </div>
              </div>

              <pre
                className="p-4 bg-slate-950 text-slate-200 font-mono text-xs leading-relaxed overflow-x-auto"
                dir="ltr"
              >
                <code>{mig.sql}</code>
              </pre>
            </article>
          ))}
        </div>
      )}

      {/* RLS Policies Tab */}
      {tab === 'rls' && (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/30 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 text-start font-medium">{t.database.colTable}</th>
                  <th className="py-3 px-3 text-start font-medium">{t.database.colPolicy}</th>
                  <th className="py-3 px-3 text-start font-medium">{t.database.colOp}</th>
                  <th className="py-3 px-3 text-start font-medium">{t.database.colRole}</th>
                  <th className="py-3 px-3 text-start font-medium">{t.database.colExpr}</th>
                  <th className="py-3 px-4 text-end font-medium">{t.database.colStatus}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                {RLS_POLICIES.map((pol) => (
                  <tr key={pol.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3.5 px-4 font-mono text-slate-900 dark:text-slate-100 whitespace-nowrap" dir="ltr">
                      {pol.table}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap" dir="ltr">
                      {pol.policyName}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap" dir="ltr">
                      {pol.operation}
                    </td>
                    <td className="py-3.5 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {pol.role}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 max-w-xs truncate" dir="ltr">
                      {pol.expression}
                    </td>
                    <td className="py-3.5 px-4 text-end whitespace-nowrap">
                      <span
                        className={`font-medium ${
                          pol.status === 'enforced'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {pol.status === 'enforced' ? t.database.enforced : t.database.review}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SQL Safety Checker Tab */}
      {tab === 'scanner' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                  {t.database.scannerTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.database.scannerSubtitle}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setSqlInput(SAFE_SQL_SAMPLE)}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {t.database.loadSafeSample}
                </button>
                <button
                  onClick={() => setSqlInput(RISKY_SQL_SAMPLE)}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {t.database.loadRiskySample}
                </button>
                <button
                  onClick={() => setSqlInput('')}
                  className="px-3 py-1.5 text-xs font-medium rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                >
                  {t.database.clearSql}
                </button>
              </div>
            </div>

            <textarea
              value={sqlInput}
              onChange={(e) => setSqlInput(e.target.value)}
              placeholder={t.database.scannerPlaceholder}
              spellCheck={false}
              dir="ltr"
              className="w-full min-h-[300px] p-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="lg:col-span-5 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              {t.database.scanIssuesTitle}
            </h3>

            {findings.length === 0 ? (
              <div className="flex items-start gap-3 p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60">
                <ShieldCheck className="w-5 h-5 shrink-0 text-emerald-700 dark:text-emerald-400 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                    {t.database.scanPassed}
                  </p>
                  <p className="text-emerald-800 dark:text-emerald-300 leading-relaxed">
                    {t.database.scanPassedDetail}
                  </p>
                </div>
              </div>
            ) : (
              <ul className="space-y-3">
                {findings.map((finding) => (
                  <li
                    key={finding.id}
                    className={`p-3.5 rounded-lg border text-xs space-y-1 ${
                      finding.severity === 'high'
                        ? 'border-rose-300 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                        : 'border-amber-300 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {finding.severity === 'high'
                          ? t.database.issueHigh
                          : t.database.issueMedium}
                      </span>
                    </div>
                    <p className="leading-relaxed opacity-95">{finding.message[locale]}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
