import { AlertTriangle, Check, Copy, ShieldCheck, Terminal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { copyToClipboard } from '../lib/exportUtils';
import { analyzeBuildLog, SAMPLE_ERROR_LOGS } from '../lib/logTroubleshooter';
import type { Locale } from '../types/deployment';

interface TroubleshooterViewProps {
  locale: Locale;
}

export function TroubleshooterView({ locale }: TroubleshooterViewProps) {
  const isFa = locale === 'fa';
  const [logText, setLogText] = useState(SAMPLE_ERROR_LOGS.missingEnvAndBuild);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const matches = useMemo(() => analyzeBuildLog(logText), [logText]);

  const handleCopyCmd = async (id: string, cmd: string) => {
    const ok = await copyToClipboard(cmd);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6 max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          {isFa ? 'عیب‌یاب هوشمند خطای بیلد' : 'Build Log Troubleshooter'}
        </h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {isFa
            ? 'اگر دیپلوی شما در ورسل با خطا متوقف شد، متن لاگ خطا را این‌جا بچسبانید تا علت دقیق و روش رفع آن به زبان ساده و کاملاً رایگان نمایش داده شود.'
            : 'Paste any failed Vercel build log below to instantly identify the root cause and get plain-language step-by-step fixes—completely free and processed locally.'}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {isFa ? 'متن لاگ خطای ورسل یا ترمینال' : 'Vercel or terminal error log'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setLogText(SAMPLE_ERROR_LOGS.missingEnvAndBuild)}
                className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {isFa ? 'نمونه Env و Build' : 'Env + Build'}
              </button>
              <button
                onClick={() => setLogText(SAMPLE_ERROR_LOGS.tsAndModule)}
                className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {isFa ? 'نمونه TS و Module' : 'TS + Module'}
              </button>
              <button
                onClick={() => setLogText(SAMPLE_ERROR_LOGS.outputDirConflict)}
                className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {isFa ? 'نمونه Output Dir' : 'Output Dir'}
              </button>
              <button
                onClick={() => setLogText('')}
                className="px-2.5 py-1 text-[11px] font-medium rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                {isFa ? 'پاک کردن' : 'Clear'}
              </button>
            </div>
          </div>

          <textarea
            value={logText}
            onChange={(e) => setLogText(e.target.value)}
            dir="ltr"
            spellCheck={false}
            placeholder={
              isFa
                ? 'Paste Vercel build error log here...'
                : 'Paste Vercel build error log here...'
            }
            className="w-full min-h-[340px] p-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </section>

        <section className="lg:col-span-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
            {isFa
              ? `راه‌حل‌های شناسایی‌شده (${matches.length})`
              : `Matched diagnoses (${matches.length})`}
          </h2>

          {!logText.trim() ? (
            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              {isFa
                ? 'یک لاگ خطا وارد کنید یا یکی از نمونه‌های بالا را بزنید.'
                : 'Paste a build error log or click one of the sample logs to see instant fixes.'}
            </div>
          ) : matches.length === 0 ? (
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-3 text-xs">
              <ShieldCheck className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  {isFa
                    ? 'خطای شناخته‌شده‌ای در این متن پیدا نشد'
                    : 'No known failure pattern matched'}
                </p>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isFa
                    ? 'مطمئن شوید کل متن بخش قرمز خطا را از بخش Deployments → Build Logs ورسل کپی کرده‌اید.'
                    : 'Make sure you copied the exact red error section from Vercel → Deployments → Build Logs.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {matches.map((rule) => (
                <article
                  key={rule.id}
                  className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        rule.severity === 'critical'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    />
                    <div className="space-y-1">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                        {rule.title[locale]}
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {rule.cause[locale]}
                      </p>
                    </div>
                  </div>

                  <ol className="list-decimal ps-5 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {rule.steps[locale].map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>

                  {rule.command && (
                    <div className="rounded-lg bg-slate-950 border border-slate-800 overflow-hidden">
                      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-slate-800 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Terminal className="w-3 h-3" />
                          {isFa ? 'دستور بررسی' : 'Suggested command'}
                        </span>
                        <button
                          onClick={() => handleCopyCmd(rule.id, rule.command!)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-slate-200 hover:bg-slate-800 cursor-pointer"
                        >
                          {copiedId === rule.id ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>
                            {copiedId === rule.id
                              ? isFa
                                ? 'کپی شد'
                                : 'Copied'
                              : isFa
                                ? 'کپی'
                                : 'Copy'}
                          </span>
                        </button>
                      </div>
                      <pre className="p-3 font-mono text-xs text-sky-200 overflow-x-auto" dir="ltr">
                        <code>{rule.command}</code>
                      </pre>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
