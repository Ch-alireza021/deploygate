import { Check, Copy, Download, Terminal } from 'lucide-react';
import { useState } from 'react';
import { DOC_CHAPTERS } from '../data/deploymentData';
import { getTranslations } from '../i18n/translations';
import { copyToClipboard, downloadTextFile } from '../lib/exportUtils';
import type { Locale } from '../types/deployment';

interface DocsViewProps {
  locale: Locale;
}

export function DocsView({ locale }: DocsViewProps) {
  const t = getTranslations(locale);
  const [activeId, setActiveId] = useState(DOC_CHAPTERS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyCommand = async (id: string, cmd: string) => {
    const ok = await copyToClipboard(cmd);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const handleDownloadDocs = () => {
    const lines: string[] = [
      locale === 'fa'
        ? '# مستندات استقرار و سازگاری با ورسل'
        : '# Deployment & Vercel Compatibility Guide',
      '',
    ];
    for (const ch of DOC_CHAPTERS) {
      lines.push(`## ${ch.index}. ${ch.title[locale]}`);
      lines.push('', ch.summary[locale], '');
      ch.steps[locale].forEach((step, idx) => {
        lines.push(`${idx + 1}. ${step}`);
      });
      if (ch.command) {
        lines.push('', '```bash', ch.command, '```');
      }
      if (ch.callout) {
        lines.push('', `> ${ch.callout[locale]}`);
      }
      lines.push('');
    }
    downloadTextFile('DEPLOYMENT.md', lines.join('\n'), 'text/markdown;charset=utf-8');
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="max-w-2xl space-y-2">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {t.docs.title}
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {t.docs.subtitle}
          </p>
        </div>
        <button
          onClick={handleDownloadDocs}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t.docs.downloadMd}</span>
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-20 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-2 pb-1">
            {t.docs.chaptersTitle}
          </p>
          <nav className="space-y-0.5">
            {DOC_CHAPTERS.map((chapter) => {
              const active = chapter.id === activeId;
              return (
                <a
                  key={chapter.id}
                  href={`#${chapter.id}`}
                  onClick={() => setActiveId(chapter.id)}
                  className={`flex items-baseline gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors ${
                    active
                      ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 font-medium'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span className="font-mono text-[11px] tabular-nums opacity-70">
                    {chapter.index}
                  </span>
                  <span className="leading-snug">{chapter.title[locale]}</span>
                </a>
              );
            })}
          </nav>
        </aside>

        <div className="lg:col-span-8 xl:col-span-9 space-y-5">
          {DOC_CHAPTERS.map((chapter) => (
            <article
              key={chapter.id}
              id={chapter.id}
              className="scroll-mt-24 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
            >
              <div className="space-y-1.5">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                  <span className="font-mono text-sm text-sky-700 dark:text-sky-400 me-2 tabular-nums">
                    {chapter.index}.
                  </span>
                  {chapter.title[locale]}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {chapter.summary[locale]}
                </p>
              </div>

              <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-decimal ps-5 leading-relaxed">
                {chapter.steps[locale].map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>

              {chapter.command && (
                <div className="rounded-lg bg-slate-950 border border-slate-800 overflow-hidden">
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-slate-800 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Terminal className="w-3.5 h-3.5" />
                      {chapter.commandLabel?.[locale]}
                    </span>
                    <button
                      onClick={() => handleCopyCommand(chapter.id, chapter.command!)}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      {copiedId === chapter.id ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedId === chapter.id ? t.docs.copied : t.docs.copyCmd}</span>
                    </button>
                  </div>
                  <pre className="p-3.5 font-mono text-xs text-sky-200 overflow-x-auto" dir="ltr">
                    <code>{chapter.command}</code>
                  </pre>
                </div>
              )}

              {chapter.callout && (
                <div className="p-3.5 rounded-lg border border-amber-300 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  {chapter.callout[locale]}
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
