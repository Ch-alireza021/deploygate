import dns from 'node:dns/promises';
import net from 'node:net';

export interface HandlerResult {
  status: number;
  body: Record<string, unknown>;
}

const GITHUB_REPO_RE = /^([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38}))\/([a-zA-Z0-9._-]{1,100})$/;
const VERCEL_HOOK_RE = /^https:\/\/api\.vercel\.com\/v1\/integrations\/deploy\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+$/;

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe80:')) return true;
    if (lower.startsWith('::ffff:')) {
      return isPrivateIp(lower.replace('::ffff:', ''));
    }
    return false;
  }
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  );
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('INVALID_URL');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('UNSUPPORTED_PROTOCOL');
  }

  const hostname = parsed.hostname;
  if (!hostname || isBlockedHostname(hostname)) {
    throw new Error('BLOCKED_HOST');
  }

  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw new Error('BLOCKED_IP');
    }
    return parsed;
  }

  const addresses = await dns.lookup(hostname, { all: true });
  if (addresses.length === 0) {
    throw new Error('DNS_FAILED');
  }
  for (const addr of addresses) {
    if (isPrivateIp(addr.address)) {
      throw new Error('BLOCKED_IP');
    }
  }

  return parsed;
}

export function parseGitHubOwnerRepo(input: string): { owner: string; repo: string } | null {
  const trimmed = input.trim().replace(/\/+$/, '').replace(/\.git$/, '');
  if (!trimmed) return null;

  // Support shorthand owner/repo
  if (!trimmed.includes('://')) {
    const match = GITHUB_REPO_RE.exec(trimmed);
    if (!match) return null;
    return { owner: match[1], repo: match[2] };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'github.com') {
    return null;
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length < 2) return null;
  const candidate = `${segments[0]}/${segments[1]}`;
  const match = GITHUB_REPO_RE.exec(candidate);
  if (!match) return null;
  return { owner: match[1], repo: match[2] };
}

async function fetchJsonWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function handleInspectRepo(rawBody: unknown): Promise<HandlerResult> {
  const repoUrl =
    typeof rawBody === 'object' && rawBody !== null && 'repoUrl' in rawBody
      ? String((rawBody as { repoUrl: unknown }).repoUrl ?? '')
      : '';

  const parsed = parseGitHubOwnerRepo(repoUrl);
  if (!parsed) {
    return {
      status: 400,
      body: { error: 'Enter a valid public GitHub URL (e.g. https://github.com/owner/repo).' },
    };
  }

  const { owner, repo } = parsed;
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'DeployGate-Preflight-Inspector',
  };

  try {
    const repoRes = await fetchJsonWithTimeout(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      { headers },
    );

    if (repoRes.status === 404) {
      return {
        status: 404,
        body: { error: 'Repository not found or is private. Make sure the repository is public.' },
      };
    }

    if (repoRes.status === 403) {
      return {
        status: 429,
        body: { error: 'GitHub API rate limit reached. Try uploading package.json or index.html directly.' },
      };
    }

    if (!repoRes.ok) {
      return { status: 502, body: { error: 'Unable to read repository metadata from GitHub.' } };
    }

    const repoData = (await repoRes.json()) as {
      full_name: string;
      default_branch: string;
      private: boolean;
      html_url: string;
      description: string | null;
      stargazers_count: number;
      language: string | null;
    };

    const contentsRes = await fetchJsonWithTimeout(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents`,
      { headers },
    );

    let rootFiles: string[] = [];
    if (contentsRes.ok) {
      const items = (await contentsRes.json()) as Array<{ name: string; type: string }>;
      if (Array.isArray(items)) {
        rootFiles = items.map((i) => i.name);
      }
    }

    let packageJson: Record<string, unknown> | null = null;
    if (rootFiles.includes('package.json')) {
      const pkgRes = await fetchJsonWithTimeout(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/package.json`,
        { headers },
      );
      if (pkgRes.ok) {
        const pkgFile = (await pkgRes.json()) as { content?: string; encoding?: string };
        if (pkgFile.content && pkgFile.encoding === 'base64') {
          try {
            const decoded = Buffer.from(pkgFile.content, 'base64').toString('utf8');
            packageJson = JSON.parse(decoded) as Record<string, unknown>;
          } catch {
            packageJson = null;
          }
        }
      }
    }

    let envExampleContent: string | null = null;
    if (rootFiles.includes('.env.example')) {
      const envRes = await fetchJsonWithTimeout(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/.env.example`,
        { headers },
      );
      if (envRes.ok) {
        const envFile = (await envRes.json()) as { content?: string; encoding?: string };
        if (envFile.content && envFile.encoding === 'base64') {
          envExampleContent = Buffer.from(envFile.content, 'base64').toString('utf8');
        }
      }
    }

    return {
      status: 200,
      body: {
        repo: {
          fullName: repoData.full_name,
          defaultBranch: repoData.default_branch,
          htmlUrl: repoData.html_url,
          description: repoData.description,
          language: repoData.language,
          stars: repoData.stargazers_count,
        },
        rootFiles,
        packageJson,
        envExampleContent,
      },
    };
  } catch {
    return {
      status: 502,
      body: { error: 'Network error while connecting to GitHub. You can upload local project files instead.' },
    };
  }
}

export async function handleTriggerDeploy(rawBody: unknown): Promise<HandlerResult> {
  const hookUrl =
    typeof rawBody === 'object' && rawBody !== null && 'hookUrl' in rawBody
      ? String((rawBody as { hookUrl: unknown }).hookUrl ?? '').trim()
      : '';

  if (!VERCEL_HOOK_RE.test(hookUrl)) {
    return {
      status: 400,
      body: {
        error:
          'Invalid Vercel Deploy Hook URL. It must start with https://api.vercel.com/v1/integrations/deploy/',
      },
    };
  }

  try {
    const response = await fetchJsonWithTimeout(hookUrl, { method: 'POST' }, 10000);
    let data: Record<string, unknown> = {};
    try {
      data = (await response.json()) as Record<string, unknown>;
    } catch {
      data = {};
    }

    if (!response.ok) {
      return {
        status: response.status,
        body: {
          error: 'Vercel rejected the Deploy Hook request. Confirm the hook is still active in Project Settings.',
        },
      };
    }

    const job = (data.job ?? {}) as { id?: string; state?: string; createdAt?: number };
    return {
      status: 200,
      body: {
        triggered: true,
        jobId: typeof job.id === 'string' ? job.id : null,
        state: typeof job.state === 'string' ? job.state : 'PENDING',
        createdAt: typeof job.createdAt === 'number' ? job.createdAt : Date.now(),
      },
    };
  } catch {
    return {
      status: 502,
      body: { error: 'Failed to reach Vercel Deploy Hook endpoint. Please retry.' },
    };
  }
}

export async function handleCheckUrl(rawBody: unknown): Promise<HandlerResult> {
  const rawUrl =
    typeof rawBody === 'object' && rawBody !== null && 'url' in rawBody
      ? String((rawBody as { url: unknown }).url ?? '').trim()
      : '';

  if (!rawUrl) {
    return { status: 400, body: { error: 'Enter a deployed HTTPS URL to verify.' } };
  }

  let parsed: URL;
  try {
    parsed = await assertSafePublicUrl(rawUrl);
  } catch (err) {
    const code = err instanceof Error ? err.message : 'INVALID_URL';
    if (code === 'BLOCKED_HOST' || code === 'BLOCKED_IP') {
      return {
        status: 400,
        body: { error: 'Private, localhost, or internal addresses cannot be checked remotely.' },
      };
    }
    return {
      status: 400,
      body: { error: 'Enter a valid public URL starting with https:// or http://.' },
    };
  }

  const startedAt = Date.now();
  try {
    const response = await fetchJsonWithTimeout(
      parsed.toString(),
      {
        method: 'GET',
        redirect: 'manual',
        headers: { 'User-Agent': 'DeployGate-Live-Verifier' },
      },
      8000,
    );

    const latencyMs = Date.now() - startedAt;
    const h = response.headers;

    return {
      status: 200,
      body: {
        url: parsed.toString(),
        reachable: response.status >= 200 && response.status < 400,
        httpStatus: response.status,
        latencyMs,
        https: parsed.protocol === 'https:',
        headers: {
          contentType: h.get('content-type') ?? null,
          cacheControl: h.get('cache-control') ?? null,
          xFrameOptions: h.get('x-frame-options') ?? null,
          xContentTypeOptions: h.get('x-content-type-options') ?? null,
          referrerPolicy: h.get('referrer-policy') ?? null,
          strictTransportSecurity: h.get('strict-transport-security') ?? null,
          server: h.get('server') ?? null,
          vercelId: h.get('x-vercel-id') ?? null,
        },
      },
    };
  } catch {
    return {
      status: 502,
      body: {
        error: 'Could not reach this URL. Confirm the deployment is finished and publicly accessible.',
      },
    };
  }
}
