import { isPublicKeyViolation } from './env';
import type { EnvVariableItem } from '../types/deployment';

export type FrameworkType = 'html' | 'vite' | 'nextjs';
export type FindingSeverity = 'critical' | 'warning' | 'pass';

export interface DiagnosticFinding {
  id: string;
  severity: FindingSeverity;
  title: { en: string; fa: string };
  detail: { en: string; fa: string };
  fix: { en: string; fa: string };
  autoFixKey?: 'generate-vercel-json' | 'generate-env-example' | 'fix-output-dir';
}

export interface ProjectInspectionInput {
  framework: FrameworkType;
  rootFiles: string[];
  packageJson: Record<string, unknown> | null;
  envExampleContent: string | null;
  envVars: EnvVariableItem[];
  indexHtmlContent?: string | null;
}

export function detectFrameworkFromFiles(
  rootFiles: string[],
  packageJson: Record<string, unknown> | null,
): FrameworkType | null {
  const deps = {
    ...((packageJson?.dependencies as Record<string, string>) ?? {}),
    ...((packageJson?.devDependencies as Record<string, string>) ?? {}),
  };

  if ('next' in deps || rootFiles.some((f) => f.startsWith('next.config.'))) {
    return 'nextjs';
  }
  if ('vite' in deps || rootFiles.some((f) => f.startsWith('vite.config.'))) {
    return 'vite';
  }
  if (rootFiles.includes('index.html') && !packageJson) {
    return 'html';
  }
  return null;
}

export function analyzeProject(input: ProjectInspectionInput): DiagnosticFinding[] {
  const findings: DiagnosticFinding[] = [];
  const { framework, rootFiles, packageJson, envExampleContent, envVars, indexHtmlContent } = input;
  const scripts = (packageJson?.scripts as Record<string, string> | undefined) ?? {};
  const deps = {
    ...((packageJson?.dependencies as Record<string, string>) ?? {}),
    ...((packageJson?.devDependencies as Record<string, string>) ?? {}),
  };

  // 1. Framework entry checks
  if (framework === 'html') {
    if (rootFiles.includes('index.html')) {
      findings.push({
        id: 'html-entry-ok',
        severity: 'pass',
        title: { en: 'Entry index.html found', fa: 'فایل اصلی index.html پیدا شد' },
        detail: {
          en: 'Vercel can serve your static site directly from the project root.',
          fa: 'ورسل می‌تواند سایت استاتیک شما را مستقیم از ریشه پروژه نمایش دهد.',
        },
        fix: { en: 'No action needed.', fa: 'نیاز به اقدامی نیست.' },
      });
    } else {
      findings.push({
        id: 'html-entry-missing',
        severity: 'critical',
        title: { en: 'Missing index.html at project root', fa: 'فایل index.html در ریشه پروژه نیست' },
        detail: {
          en: 'Static HTML deployments return 404 on Vercel without an index.html in the root folder.',
          fa: 'بدون فایل index.html در پوشه اصلی، ورسل خطای 404 نمایش می‌دهد.',
        },
        fix: {
          en: 'Move your main HTML file to the root directory and rename it to index.html, or download our starter template in Step 4.',
          fa: 'فایل اصلی را به ریشه پروژه منتقل کرده و نامش را index.html بگذارید یا قالب آماده مرحله ۴ را دانلود کنید.',
        },
      });
    }

    if (indexHtmlContent && /src=["']\/?(?:C:|\/Users\/|\/home\/)/i.test(indexHtmlContent)) {
      findings.push({
        id: 'html-local-path',
        severity: 'critical',
        title: { en: 'Absolute computer file paths found', fa: 'آدرس محلی سیستم در HTML پیدا شد' },
        detail: {
          en: 'Paths like C:\\ or /Users/ break after deploying online.',
          fa: 'مسیرهای مثل C:\\ یا /Users/ بعد از دیپلوی آنلاین باز نمی‌شوند.',
        },
        fix: {
          en: 'Replace them with relative paths like ./images/logo.png or ./style.css.',
          fa: 'آن‌ها را با مسیرهای نسبی مثل ./images/logo.png یا ./style.css جایگزین کنید.',
        },
      });
    }
  } else {
    // Vite or Next.js package.json checks
    if (!packageJson) {
      findings.push({
        id: 'pkg-missing',
        severity: 'critical',
        title: { en: 'package.json not found', fa: 'فایل package.json پیدا نشد' },
        detail: {
          en: 'React/Vite and Next.js projects require package.json in the repository root so Vercel knows what to install and build.',
          fa: 'پروژه‌های React/Vite و Next.js برای نصب و بیلد روی ورسل به package.json در ریشه مخزن نیاز دارند.',
        },
        fix: {
          en: 'Upload the folder that contains package.json or verify your GitHub Root Directory setting in Vercel.',
          fa: 'مطمئن شوید package.json در ریشه پروژه است یا Root Directory را در ورسل روی پوشه فرعی تنظیم کنید.',
        },
      });
    } else {
      if (typeof scripts.build === 'string' && scripts.build.trim()) {
        findings.push({
          id: 'build-script-ok',
          severity: 'pass',
          title: { en: 'Build script configured', fa: 'اسکریپت build تنظیم شده است' },
          detail: {
            en: `Found build command: ${scripts.build}`,
            fa: `دستور بیلد شناسایی شد: ${scripts.build}`,
          },
          fix: { en: 'No action needed.', fa: 'نیاز به اقدامی نیست.' },
        });
      } else {
        findings.push({
          id: 'build-script-missing',
          severity: 'critical',
          title: { en: 'Missing "build" script in package.json', fa: 'اسکریپت build در package.json وجود ندارد' },
          detail: {
            en: 'Vercel runs npm run build automatically; without it, deployment stops immediately.',
            fa: 'ورسل دستور npm run build را اجرا می‌کند و نبود آن باعث توقف دیپلوی می‌شود.',
          },
          fix: {
            en:
              framework === 'nextjs'
                ? 'Add "build": "next build" under "scripts" in package.json.'
                : 'Add "build": "vite build" under "scripts" in package.json.',
            fa:
              framework === 'nextjs'
                ? 'خط "build": "next build" را در بخش scripts فایل package.json اضافه کنید.'
                : 'خط "build": "vite build" را در بخش scripts فایل package.json اضافه کنید.',
          },
        });
      }

      if (framework === 'vite' && !('vite' in deps)) {
        findings.push({
          id: 'vite-dep-missing',
          severity: 'warning',
          title: { en: 'Vite package not listed in dependencies', fa: 'پکیج vite در package.json دیده نشد' },
          detail: {
            en: 'Your selected framework is React + Vite, but vite was not found in dependencies or devDependencies.',
            fa: 'فریم‌ورک انتخابی React + Vite است اما پکیج vite در لیست وابستگی‌ها یافت نشد.',
          },
          fix: {
            en: 'Switch the framework selector above or install vite with npm install -D vite.',
            fa: 'فریم‌ورک را روی گزینه درست بگذارید یا دستور npm install -D vite را اجرا کنید.',
          },
        });
      }

      if (framework === 'nextjs' && !('next' in deps)) {
        findings.push({
          id: 'next-dep-missing',
          severity: 'warning',
          title: { en: 'Next.js package not listed in dependencies', fa: 'پکیج next در package.json دیده نشد' },
          detail: {
            en: 'Your selected framework is Next.js, but next was not found in dependencies.',
            fa: 'فریم‌ورک انتخابی Next.js است اما پکیج next در لیست وابستگی‌ها پیدا نشد.',
          },
          fix: {
            en: 'Switch the framework selector above or verify your repo contains a Next.js app.',
            fa: 'فریم‌ورک را تغییر دهید یا مطمئن شوید مخزن درست انتخاب شده است.',
          },
        });
      }

      if (framework === 'vite' && !rootFiles.includes('index.html')) {
        findings.push({
          id: 'vite-index-missing',
          severity: 'warning',
          title: { en: 'index.html missing from root', fa: 'فایل index.html در ریشه پروژه نیست' },
          detail: {
            en: 'Standard Vite apps expect index.html at the root folder as the entry page.',
            fa: 'پروژه‌های استاندارد Vite به index.html در پوشه اصلی نیاز دارند.',
          },
          fix: {
            en: 'Ensure index.html is located right next to package.json.',
            fa: 'فایل index.html را در کنار package.json قرار دهید.',
          },
        });
      }

      // Hardcoded lockfile check
      const hasLockfile =
        rootFiles.includes('package-lock.json') ||
        rootFiles.includes('pnpm-lock.yaml') ||
        rootFiles.includes('yarn.lock') ||
        rootFiles.includes('bun.lockb') ||
        rootFiles.includes('bun.lock');
      if (hasLockfile) {
        findings.push({
          id: 'lockfile-ok',
          severity: 'pass',
          title: { en: 'Dependency lockfile detected', fa: 'فایل lockfile وابستگی‌ها پیدا شد' },
          detail: {
            en: 'Builds on Vercel will install reproducible dependency versions.',
            fa: 'نسخه پکیج‌ها هنگام بیلد روی ورسل دقیق و پایدار نصب می‌شود.',
          },
          fix: { en: 'No action needed.', fa: 'نیاز به اقدامی نیست.' },
        });
      } else {
        findings.push({
          id: 'lockfile-missing',
          severity: 'warning',
          title: { en: 'No lockfile found (package-lock.json)', fa: 'فایل package-lock.json پیدا نشد' },
          detail: {
            en: 'Without a lockfile, Vercel may install newer incompatible package versions.',
            fa: 'بدون lockfile ممکن است در ورسل نسخه ناسازگاری از پکیج‌ها نصب شود.',
          },
          fix: {
            en: 'Run npm install locally and commit package-lock.json to GitHub.',
            fa: 'دستور npm install را روی سیستم اجرا کنید و package-lock.json را کامیت نمایید.',
          },
        });
      }
    }
  }

  // 2. vercel.json check
  if (rootFiles.includes('vercel.json')) {
    findings.push({
      id: 'vercel-json-ok',
      severity: 'pass',
      title: { en: 'vercel.json already present', fa: 'فایل vercel.json موجود است' },
      detail: {
        en: 'Custom routing and security headers are configured in your repository.',
        fa: 'تنظیمات مسیریابی و هدرهای امنیتی در مخزن شما وجود دارد.',
      },
      fix: { en: 'Review generated headers in Step 4 to ensure SPA fallback and caching are included.', fa: 'در مرحله ۴ هدرهای پیشنهادی را مقایسه کنید.' },
    });
  } else {
    findings.push({
      id: 'vercel-json-missing',
      severity: 'warning',
      title: { en: 'vercel.json not found', fa: 'فایل vercel.json ساخته نشده است' },
      detail: {
        en:
          framework === 'vite'
            ? 'Without SPA rewrite rules in vercel.json, refreshing subpages on Vercel can return 404.'
            : 'Adding vercel.json enforces security headers and clean caching rules automatically.',
        fa:
          framework === 'vite'
            ? 'بدون تنظیم rewrite در vercel.json، رفرش کردن صفحات داخلی روی ورسل خطای 404 می‌دهد.'
            : 'داشتن vercel.json هدرهای امنیتی و قوانین کش را خودکار فعال می‌کند.',
      },
      fix: {
        en: 'We will generate a ready-to-use vercel.json tailored for your framework in Step 4.',
        fa: 'در مرحله ۴ فایل آماده vercel.json مخصوص فریم‌ورک شما تولید می‌شود.',
      },
      autoFixKey: 'generate-vercel-json',
    });
  }

  // 3. .env.example check
  if (rootFiles.includes('.env.example')) {
    findings.push({
      id: 'env-example-ok',
      severity: 'pass',
      title: { en: '.env.example template found', fa: 'قالب .env.example موجود است' },
      detail: {
        en: 'Your project documents required variables without committing secrets.',
        fa: 'متغیرهای لازم بدون قرار دادن کلید واقعی مستند شده‌اند.',
      },
      fix: { en: 'No action needed.', fa: 'نیاز به اقدامی نیست.' },
    });
  } else {
    findings.push({
      id: 'env-example-missing',
      severity: 'warning',
      title: { en: 'Missing .env.example file', fa: 'فایل .env.example موجود نیست' },
      detail: {
        en: 'A template helps you remember which environment variables to paste into Vercel.',
        fa: 'این فایل کمک می‌کند هیچ متغیر محیطی را هنگام تنظیم در پنل ورسل فراموش نکنید.',
      },
      fix: {
        en: 'Included automatically in your downloadable bundle in Step 4.',
        fa: 'این فایل به‌صورت خودکار داخل پکیج دانلودی مرحله ۴ قرار می‌گیرد.',
      },
      autoFixKey: 'generate-env-example',
    });
  }

  // 4. Accidental committed .env warning
  if (rootFiles.some((f) => f === '.env' || f === '.env.local' || f === '.env.production')) {
    findings.push({
      id: 'committed-env',
      severity: 'critical',
      title: { en: 'Real .env file detected in repository root', fa: 'فایل واقعی .env در مخزن دیده شد' },
      detail: {
        en: 'Committing .env files can expose API keys and database passwords publicly on GitHub.',
        fa: 'آپلود فایل .env در گیت‌هاب می‌تواند کلیدها و رمز دیتابیس شما را افشا کند.',
      },
      fix: {
        en: 'Remove .env from Git tracking, add .env* to .gitignore, and rotate any exposed keys immediately.',
        fa: 'فایل .env را از گیت حذف کنید، .env* را به .gitignore اضافه کنید و کلیدهای افشاشده را تعویض نمایید.',
      },
    });
  }

  // 5. Public prefix secret leak check (from envVars + .env.example content)
  const leakedKeys: string[] = [];
  for (const v of envVars) {
    if (isPublicKeyViolation(v.key)) leakedKeys.push(v.key);
  }
  if (envExampleContent) {
    for (const line of envExampleContent.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const key = trimmed.split('=')[0]?.trim() ?? '';
      if (key && isPublicKeyViolation(key) && !leakedKeys.includes(key)) {
        leakedKeys.push(key);
      }
    }
  }

  if (leakedKeys.length > 0) {
    findings.push({
      id: 'public-secret-leak',
      severity: 'critical',
      title: {
        en: `Privileged key exposed with public prefix: ${leakedKeys.join(', ')}`,
        fa: `کلید حساس با پیشوند عمومی: ${leakedKeys.join(', ')}`,
      },
      detail: {
        en: 'Keys starting with VITE_ or NEXT_PUBLIC_ are visible to every visitor inside browser JavaScript.',
        fa: 'متغیرهایی که با VITE_ یا NEXT_PUBLIC_ شروع می‌شوند برای تمام کاربران در مرورگر قابل دیدن هستند.',
      },
      fix: {
        en: 'Remove the public prefix and keep these credentials strictly on the server.',
        fa: 'پیشوند عمومی را حذف کنید و این کلیدها را فقط در تنظیمات سمت سرور نگه دارید.',
      },
    });
  } else {
    findings.push({
      id: 'secret-prefix-ok',
      severity: 'pass',
      title: { en: 'No client-side secret prefix leaks found', fa: 'خطای افشای پیشوند عمومی دیده نشد' },
      detail: {
        en: 'All tracked public and server-only variables follow safe naming separation.',
        fa: 'تفکیک نام‌گذاری متغیرهای عمومی و سرور ایمن است.',
      },
      fix: { en: 'No action needed.', fa: 'نیاز به اقدامی نیست.' },
    });
  }

  return findings;
}
