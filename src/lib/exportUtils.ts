import type { DeploymentEnv, EnvVariableItem, Locale, ReadinessItem } from '../types/deployment';

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

export function generateEnvTemplate(vars: EnvVariableItem[]): string {
  const publicVars = vars.filter((v) => v.scope === 'public');
  const serverVars = vars.filter((v) => v.scope === 'server');

  const lines: string[] = [
    '# DeployGate — Environment Variables Template',
    '# Copy to .env.local for local development. Never commit real secrets.',
    '',
    '# --- PUBLIC / CLIENT-SAFE VARIABLES ---',
  ];

  for (const v of publicVars) {
    lines.push(`# ${v.description.en}${v.required ? ' (Required)' : ' (Optional)'}`);
    lines.push(`${v.key}="${v.exampleValue}"`);
    lines.push('');
  }

  lines.push('# --- SERVER-ONLY / PRIVILEGED VARIABLES (NEVER EXPOSE TO CLIENT) ---');
  for (const v of serverVars) {
    lines.push(`# ${v.description.en}${v.required ? ' (Required)' : ' (Optional)'}`);
    lines.push(`${v.key}="${v.exampleValue}"`);
    lines.push('');
  }

  return lines.join('\n');
}

export function buildMarkdownReport(
  checks: ReadinessItem[],
  envVars: EnvVariableItem[],
  activeEnv: DeploymentEnv,
  locale: Locale,
): string {
  const verified = checks.filter((c) => c.status === 'verified').length;
  const blocked = checks.filter((c) => c.status === 'blocked').length;
  const timestamp = new Date().toISOString();

  const lines: string[] = [
    `# DeployGate Readiness Report`,
    '',
    `- Generated: ${timestamp}`,
    `- Active target environment: ${activeEnv}`,
    `- Locale: ${locale}`,
    `- Checklist progress: ${verified}/${checks.length} verified (${blocked} blocked)`,
    '',
    '## Readiness Checklist',
    '',
  ];

  for (const item of checks) {
    const marker = item.status === 'verified' ? '[x]' : item.status === 'blocked' ? '[!]' : '[ ]';
    lines.push(`- ${marker} **${item.title.en}** — ${item.status.toUpperCase()}`);
    if (item.note.trim()) {
      lines.push(`  - Note: ${item.note.trim()}`);
    }
  }

  lines.push('', '## Environment Variables Matrix', '', '| Key | Scope | Local | Preview | Production |', '| --- | --- | --- | --- | --- |');
  for (const v of envVars) {
    lines.push(
      `| \`${v.key}\` | ${v.scope} | ${v.environments.local ? 'Yes' : 'No'} | ${v.environments.preview ? 'Yes' : 'No'} | ${v.environments.production ? 'Yes' : 'No'} |`,
    );
  }

  return lines.join('\n');
}
