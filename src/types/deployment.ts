import type { FrameworkType } from '../lib/projectAnalyzer';

export type Locale = 'en' | 'fa';
export type ThemeMode = 'light' | 'dark';
export type DeploymentEnv = 'local' | 'preview' | 'production';

export type NavSection =
  | 'projects'
  | 'wizard'
  | 'troubleshooter'
  | 'database'
  | 'docs';

export type EnvScope = 'public' | 'server';

export interface EnvVariableItem {
  id: string;
  key: string;
  scope: EnvScope;
  required: boolean;
  exampleValue: string;
  description: {
    en: string;
    fa: string;
  };
  environments: Record<DeploymentEnv, boolean>;
}

export type CheckStatus = 'pending' | 'verified' | 'blocked';

export interface ReadinessItem {
  id: string;
  category: 'build' | 'security' | 'database' | 'ux';
  title: { en: string; fa: string };
  description: { en: string; fa: string };
  verificationHint: { en: string; fa: string };
  status: CheckStatus;
  note: string;
}

export interface MigrationRecord {
  id: string;
  filename: string;
  appliedOn: Record<DeploymentEnv, boolean>;
  createdAt: string;
  summary: { en: string; fa: string };
  hasRls: boolean;
  sql: string;
}

export interface RlsPolicyRecord {
  id: string;
  table: string;
  policyName: string;
  operation: 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE' | 'ALL';
  role: string;
  expression: string;
  status: 'enforced' | 'review';
}

export interface DocChapter {
  id: string;
  index: string;
  title: { en: string; fa: string };
  summary: { en: string; fa: string };
  steps: { en: string[]; fa: string[] };
  command?: string;
  commandLabel?: { en: string; fa: string };
  callout?: { en: string; fa: string };
}

export interface ConfigArtifact {
  id: string;
  filename: string;
  path: string;
  language: 'json' | 'yaml' | 'ts' | 'sql' | 'env';
  summary: { en: string; fa: string };
  content: string;
}

export interface DeployHistoryEntry {
  id: string;
  projectId: string;
  method: 'zip' | 'vercel-import' | 'deploy-hook' | 'url-check' | 'inspect';
  status: 'success' | 'warning' | 'failed';
  timestamp: string;
  summary: { en: string; fa: string };
  liveUrl?: string;
}

export interface ProjectRecord {
  id: string;
  name: string;
  framework: FrameworkType;
  repoUrl: string;
  productionUrl: string;
  includeSupabase: boolean;
  includeCi: boolean;
  currentStep: number; // 1..5
  rootFiles: string[];
  packageJson: Record<string, unknown> | null;
  envExampleContent: string | null;
  indexHtmlContent: string | null;
  envVars: EnvVariableItem[];
  lastCheckedAt: string | null;
  lastCriticalCount: number;
  lastWarningCount: number;
  bundlePreparedAt?: string | null;
  envReviewed?: boolean;
  updatedAt: string;
}
