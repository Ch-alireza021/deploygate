export interface TroubleshootRule {
  id: string;
  pattern: RegExp;
  severity: 'critical' | 'warning';
  title: { en: string; fa: string };
  cause: { en: string; fa: string };
  steps: { en: string[]; fa: string[] };
  command?: string;
}

export const TROUBLESHOOT_RULES: TroubleshootRule[] = [
  {
    id: 'output-dir',
    pattern: /No Output Directory named|output directory.*not found|Could not find.*dist|build.*directory.*missing/i,
    severity: 'critical',
    title: {
      en: 'Wrong Output Directory configured in Vercel',
      fa: 'پوشه خروجی (Output Directory) اشتباه تنظیم شده است',
    },
    cause: {
      en: 'Vercel expects a different folder name (like `build` or `public`) than what your build actually creates (for Vite it is `dist`).',
      fa: 'ورسل دنبال نام پوشه دیگری می‌گردد (در حالی که Vite خروجی را در `dist` می‌سازد).',
    },
    steps: {
      en: [
        'Open Vercel Project Settings → General → Build & Development Settings.',
        'For Vite apps, set Output Directory to `dist`. For static HTML, leave it blank or `.`.',
        'Or place our generated vercel.json in your project root and redeploy.',
      ],
      fa: [
        'در پنل ورسل به Settings → General → Build & Development Settings بروید.',
        'برای Vite مقدار Output Directory را `dist` بگذارید و برای HTML ساده خالی یا `.` بگذارید.',
        'یا فایل vercel.json تولیدشده توسط دیپلوی‌گیت را در ریشه پروژه قرار دهید و دوباره دیپلوی کنید.',
      ],
    },
  },
  {
    id: 'missing-build-script',
    pattern: /Missing script:?\s*["']?build["']?|npm ERR!.*build/i,
    severity: 'critical',
    title: {
      en: 'Missing "build" script in package.json',
      fa: 'اسکریپت build در package.json تعریف نشده است',
    },
    cause: {
      en: 'Vercel automatically executes `npm run build`, which is missing from your `package.json`.',
      fa: 'ورسل به‌طور خودکار دستور `npm run build` را اجرا می‌کند که در پروژه شما وجود ندارد.',
    },
    steps: {
      en: [
        'Open package.json in the root folder.',
        'Add `"build": "vite build"` (for Vite) or `"build": "next build"` (for Next.js) inside `"scripts"`.',
        'Commit and push to GitHub to re-trigger Vercel.',
      ],
      fa: [
        'فایل package.json را در پوشه اصلی باز کنید.',
        'داخل بخش `"scripts"` خط `"build": "vite build"` (برای Vite) یا `"build": "next build"` (برای Next.js) را اضافه کنید.',
        'تغییرات را در گیت‌هاب پوش کنید تا دیپلوی دوباره شروع شود.',
      ],
    },
  },
  {
    id: 'module-not-found',
    pattern: /Cannot find module|Module not found|ERR_MODULE_NOT_FOUND|Could not resolve/i,
    severity: 'critical',
    title: {
      en: 'Missing package or wrong file case sensitivity',
      fa: 'پکیج نصب نشده یا حروف بزرگ/کوچک نام فایل اشتباه است',
    },
    cause: {
      en: 'Linux servers on Vercel are strictly case-sensitive (`Header.tsx` ≠ `header.tsx`), or a required package is missing from `package.json`.',
      fa: 'سرورهای لینوکس ورسل به حروف بزرگ و کوچک حساس هستند (`Header.tsx` با `header.tsx` فرق دارد) یا یک پکیج در `package.json` ثبت نشده است.',
    },
    steps: {
      en: [
        'Check the exact spelling and uppercase/lowercase letters in the failing import line.',
        'If it is an npm package, install it cleanly with `npm install <package-name>` and commit `package.json` + `package-lock.json`.',
        'Run `npm run build` locally to confirm zero missing imports.',
      ],
      fa: [
        'املای دقیق و بزرگ/کوچک بودن حروف را در خط import ذکرشده در خطا چک کنید.',
        'اگر نام یک کتابخانه است، آن را با `npm install` نصب کنید و هم `package.json` و هم `package-lock.json` را کامیت نمایید.',
        'دستور `npm run build` را روی سیستم خود اجرا کنید تا مطمئن شوید خطا برطرف شده است.',
      ],
    },
    command: 'npm install && npm run build',
  },
  {
    id: 'ts-error',
    pattern: /error TS\d+:|Type error:|Property .* does not exist on type/i,
    severity: 'critical',
    title: {
      en: 'TypeScript compilation error',
      fa: 'خطای تایپ‌اسکریپت هنگام بیلد',
    },
    cause: {
      en: 'Vercel enforces strict TypeScript checks during production builds and blocks deployment until type mismatches are resolved.',
      fa: 'ورسل هنگام بیلد پروداکشن خطاهای تایپ‌اسکریپت را سخت‌گیرانه بررسی می‌کند و تا رفع آن‌ها دیپلوی را متوقف می‌کند.',
    },
    steps: {
      en: [
        'Run `npx tsc --noEmit` locally to see the exact file and line number.',
        'Fix the mismatched type, missing prop, or unused variable shown in the output.',
        'Re-run `npm run build` before pushing to GitHub.',
      ],
      fa: [
        'دستور `npx tsc --noEmit` را اجرا کنید تا فایل و شماره خط دقیق خطا مشخص شود.',
        'تایپ نامنطبق، پراپ جاافتاده یا متغیر تعریف‌نشده را اصلاح کنید.',
        'دوباره `npm run build` را اجرا کرده و بعد به گیت‌هاب بفرستید.',
      ],
    },
    command: 'npx tsc --noEmit',
  },
  {
    id: 'npm-peer-deps',
    pattern: /ERESOLVE|unable to resolve dependency tree|peer dep/i,
    severity: 'critical',
    title: {
      en: 'Dependency version conflict (npm ERESOLVE)',
      fa: 'تداخل نسخه پکیج‌ها (ERESOLVE)',
    },
    cause: {
      en: 'Two packages request incompatible peer versions (common with React 19 and older plugins).',
      fa: 'دو کتابخانه نیازمند نسخه‌های ناسازگار از یک پکیج مشترک هستند (مثلاً با React 19 رایج است).',
    },
    steps: {
      en: [
        'Upgrade the outdated package listed in the error message to a React 19 compatible version.',
        'Delete `node_modules` and run `npm install` cleanly, then commit the updated `package-lock.json`.',
        'Avoid permanently hiding errors with `--force` unless verified.',
      ],
      fa: [
        'کتابخانه قدیمی اشاره‌شده در خطا را به نسخه سازگار ارتقا دهید.',
        'پوشه `node_modules` را حذف و `npm install` را مجدداً اجرا کنید و `package-lock.json` جدید را کامیت نمایید.',
        'تا جای ممکن از `--force` برای پنهان کردن خطا استفاده نکنید.',
      ],
    },
  },
  {
    id: 'node-version',
    pattern: /engine "node" is incompatible|Unsupported engine|Node\.js version/i,
    severity: 'warning',
    title: {
      en: 'Node.js version mismatch',
      fa: 'ناسازگاری نسخه Node.js',
    },
    cause: {
      en: 'One of your dependencies requires a newer Node.js LTS release than Vercel is currently selecting.',
      fa: 'یکی از کتابخانه‌ها به نسخه جدیدتری از Node.js نسبت به تنظیم فعلی ورسل نیاز دارد.',
    },
    steps: {
      en: [
        'Open Vercel Project Settings → General → Node.js Version.',
        'Select Node.js `22.x` LTS and save.',
        'Optionally add `"engines": { "node": "22.x" }` inside package.json.',
      ],
      fa: [
        'در پنل ورسل به Settings → General → Node.js Version بروید.',
        'نسخه `22.x` LTS را انتخاب و ذخیره کنید.',
        'می‌توانید `"engines": { "node": "22.x" }` را در `package.json` هم ثبت نمایید.',
      ],
    },
  },
  {
    id: 'missing-env',
    pattern: /undefined.*SUPABASE|Invalid URL.*env|Missing environment variable|NEXT_PUBLIC_|VITE_.*undefined/i,
    severity: 'critical',
    title: {
      en: 'Missing environment variable on Vercel',
      fa: 'متغیر محیطی روی ورسل تعریف نشده است',
    },
    cause: {
      en: 'Your `.env.local` file stays on your computer and is never uploaded to GitHub, so Vercel needs those keys manually.',
      fa: 'فایل `.env.local` فقط روی سیستم شماست و در گیت‌هاب آپلود نمی‌شود؛ پس باید کلیدها را در ورسل ثبت کنید.',
    },
    steps: {
      en: [
        'Open Step 3 of the Launch Wizard and download/copy your `.env.example`.',
        'In Vercel → Project Settings → Environment Variables, add each key for Preview and Production.',
        'Trigger a fresh redeploy because build-time keys apply only to new builds.',
      ],
      fa: [
        'در مرحله ۳ ویزارد، لیست متغیرهای مورد نیاز و `.env.example` را کپی کنید.',
        'در پنل ورسل → Settings → Environment Variables کلیدها را برای Preview و Production ثبت نمایید.',
        'دوباره یک دیپلوی جدید بزنید تا مقادیر جدید داخل بیلد قرار گیرند.',
      ],
    },
  },
  {
    id: '404-spa',
    pattern: /404:?\s*NOT_FOUND|This page could not be found/i,
    severity: 'warning',
    title: {
      en: '404 Not Found on page refresh or root route',
      fa: 'خطای 404 هنگام باز کردن یا رفرش صفحات',
    },
    cause: {
      en: 'Single-page React/Vite apps need a rewrite rule in `vercel.json` so sub-routes serve `index.html`.',
      fa: 'اپ‌های تک‌صفحه‌ای React/Vite برای رفرش کردن مسیرهای داخلی به قانون rewrite در `vercel.json` نیاز دارند.',
    },
    steps: {
      en: [
        'Download the tailored `vercel.json` from Step 4 of the Launch Wizard.',
        'Place it in the root folder next to `package.json`, commit, and redeploy.',
      ],
      fa: [
        'فایل آماده `vercel.json` را از مرحله ۴ ویزارد دانلود کنید.',
        'آن را کنار `package.json` در پوشه اصلی بگذارید، کامیت کنید و دوباره دیپلوی نمایید.',
      ],
    },
  },
];

export function analyzeBuildLog(logText: string): TroubleshootRule[] {
  if (!logText.trim()) return [];
  return TROUBLESHOOT_RULES.filter((rule) => rule.pattern.test(logText));
}

export const SAMPLE_ERROR_LOGS = {
  missingEnvAndBuild: `Running "vercel build"
npm ERR! Missing script: "build"
Error: Invalid URL: VITE_SUPABASE_URL is undefined`,
  tsAndModule: `src/components/Header.tsx(12,18): error TS2339: Property 'title' does not exist on type 'Props'.
Error: Cannot find module './navbar' from 'src/App.tsx'`,
  outputDirConflict: `Error: No Output Directory named "public" found after the Build completed.
Update vercel.json outputDirectory to "dist".`,
};
