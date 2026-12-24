import {
  BookOpen,
  Database,
  FolderKanban,
  Menu,
  Moon,
  Rocket,
  Stethoscope,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { DatabaseView } from './components/DatabaseView';
import { DocsView } from './components/DocsView';
import { LaunchWizardView } from './components/LaunchWizardView';
import { ProjectsHubView } from './components/ProjectsHubView';
import { TroubleshooterView } from './components/TroubleshooterView';
import {
  INITIAL_ENV_VARS,
  INITIAL_MIGRATIONS,
} from './data/deploymentData';
import { usePersistentState } from './hooks/usePersistentState';
import type {
  DeployHistoryEntry,
  DeploymentEnv,
  Locale,
  MigrationRecord,
  NavSection,
  ProjectRecord,
  ThemeMode,
} from './types/deployment';

function createStarterProject(name = 'My Website', index = 1): ProjectRecord {
  return {
    id: `proj-${Date.now()}-${index}`,
    name,
    framework: 'vite',
    repoUrl: '',
    productionUrl: '',
    includeSupabase: false,
    includeCi: true,
    currentStep: 1,
    rootFiles: [],
    packageJson: null,
    envExampleContent: null,
    indexHtmlContent: null,
    envVars: INITIAL_ENV_VARS.slice(0, 5),
    lastCheckedAt: null,
    lastCriticalCount: 0,
    lastWarningCount: 0,
    updatedAt: new Date().toISOString(),
  };
}

export default function App() {
  const [locale, setLocale] = usePersistentState<Locale>('deploygate_lang', 'fa');
  const [theme, setTheme] = usePersistentState<ThemeMode>('deploygate_theme', () => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  });

  const [activeSection, setActiveSection] = useState<NavSection>('projects');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [projects, setProjects] = usePersistentState<ProjectRecord[]>(
    'deploygate_projects_v2',
    () => [createStarterProject('Sample React App', 1)],
  );
  const [activeProjectId, setActiveProjectId] = usePersistentState<string>(
    'deploygate_active_project_v2',
    () => projects[0]?.id ?? '',
  );
  const [history, setHistory] = usePersistentState<DeployHistoryEntry[]>(
    'deploygate_history_v2',
    [],
  );
  const [migrations, setMigrations] = usePersistentState<MigrationRecord[]>(
    'deploygate_migrations_v1',
    INITIAL_MIGRATIONS,
  );

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Sync lang & RTL/LTR direction on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.lang = locale;
    root.dir = locale === 'fa' ? 'rtl' : 'ltr';
  }, [locale]);

  const isFa = locale === 'fa';
  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];

  const navItems: { id: NavSection; label: string; icon: typeof FolderKanban }[] = [
    { id: 'projects', label: isFa ? 'پروژه‌های من' : 'My Projects', icon: FolderKanban },
    { id: 'wizard', label: isFa ? 'ویزارد دیپلوی' : 'Launch Wizard', icon: Rocket },
    { id: 'troubleshooter', label: isFa ? 'عیب‌یاب لاگ خطا' : 'Log Troubleshooter', icon: Stethoscope },
    { id: 'database', label: isFa ? 'دیتابیس و RLS' : 'Database & RLS', icon: Database },
    { id: 'docs', label: isFa ? 'مستندات و راهنما' : 'Documentation', icon: BookOpen },
  ];

  const activeNavLabel = navItems.find((i) => i.id === activeSection)?.label ?? '';

  const selectSection = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenProject = (id: string, step?: number) => {
    setActiveProjectId(id);
    if (step) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, currentStep: step, updatedAt: new Date().toISOString() } : p,
        ),
      );
    }
    selectSection('wizard');
  };

  const handleCreateProject = () => {
    const nextNum = projects.length + 1;
    const created = createStarterProject(
      isFa ? `پروژه جدید ${nextNum}` : `New Site ${nextNum}`,
      nextNum,
    );
    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(created.id);
    selectSection('wizard');
  };

  const handleDuplicateProject = (id: string) => {
    const src = projects.find((p) => p.id === id);
    if (!src) return;
    const copy: ProjectRecord = {
      ...src,
      id: `proj-${Date.now()}`,
      name: `${src.name} (${isFa ? 'کپی' : 'Copy'})`,
      updatedAt: new Date().toISOString(),
    };
    setProjects((prev) => [copy, ...prev]);
    setActiveProjectId(copy.id);
  };

  const handleDeleteProject = (id: string) => {
    if (projects.length <= 1) return;
    const remaining = projects.filter((p) => p.id !== id);
    setProjects(remaining);
    if (activeProjectId === id && remaining[0]) {
      setActiveProjectId(remaining[0].id);
    }
  };

  const handleUpdateActiveProject = (patch: Partial<ProjectRecord>) => {
    if (!activeProject) return;
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProject.id ? { ...p, ...patch } : p)),
    );
  };

  const handleLogHistory = (
    entry: Omit<DeployHistoryEntry, 'id' | 'timestamp' | 'projectId'>,
  ) => {
    if (!activeProject) return;
    const fullEntry: DeployHistoryEntry = {
      ...entry,
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      projectId: activeProject.id,
      timestamp: new Date().toISOString(),
    };
    setHistory((prev) => [fullEntry, ...prev].slice(0, 50));
  };

  const handleImportBackup = (data: {
    projects: ProjectRecord[];
    history: DeployHistoryEntry[];
  }) => {
    if (data.projects.length === 0) return;
    setProjects(data.projects);
    setActiveProjectId(data.projects[0].id);
    setHistory(data.history);
  };

  const handleToggleMigrationApplied = (id: string, env: DeploymentEnv) => {
    setMigrations((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, appliedOn: { ...m.appliedOn, [env]: !m.appliedOn[env] } } : m,
      ),
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0b0f17] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 lg:start-0 border-e border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 z-30">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
          <button
            onClick={() => selectSection('projects')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isFa ? 'دیپلوی‌گیت' : 'DeployGate'}
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => selectSection(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  active
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-50'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1">
          <p className="font-medium text-slate-700 dark:text-slate-300 truncate">
            {activeProject?.name}
          </p>
          <p>
            {isFa ? 'ذخیره رایگان روی مرورگر' : 'Free local browser storage'}
          </p>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 border-e border-slate-200 dark:border-slate-800 flex flex-col h-full z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
                {isFa ? 'دیپلوی‌گیت' : 'DeployGate'}
              </span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label={isFa ? 'بستن منو' : 'Close menu'}
                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => selectSection(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-50'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:ps-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#0b0f17]/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label={isFa ? 'باز کردن منو' : 'Open menu'}
              className="lg:hidden p-2 -ms-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                {isFa ? 'استودیوی استقرار' : 'Launch Studio'}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setLocale((prev) => (prev === 'en' ? 'fa' : 'en'))}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isFa ? 'English' : 'فارسی'}
            </button>

            <button
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={() => selectSection('wizard')}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Rocket className="w-3.5 h-3.5" />
              <span>{isFa ? 'ادامه دیپلوی' : 'Launch Wizard'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {activeSection === 'projects' && (
            <ProjectsHubView
              locale={locale}
              projects={projects}
              activeProjectId={activeProject?.id ?? ''}
              history={history}
              onOpenProject={handleOpenProject}
              onCreateProject={handleCreateProject}
              onDuplicateProject={handleDuplicateProject}
              onDeleteProject={handleDeleteProject}
              onImportBackup={handleImportBackup}
            />
          )}

          {activeSection === 'wizard' && activeProject && (
            <LaunchWizardView
              locale={locale}
              project={activeProject}
              onUpdateProject={handleUpdateActiveProject}
              onLogHistory={handleLogHistory}
              onOpenTroubleshooter={() => selectSection('troubleshooter')}
            />
          )}

          {activeSection === 'troubleshooter' && <TroubleshooterView locale={locale} />}

          {activeSection === 'database' && (
            <DatabaseView
              locale={locale}
              migrations={migrations}
              onToggleMigrationApplied={handleToggleMigrationApplied}
            />
          )}

          {activeSection === 'docs' && <DocsView locale={locale} />}
        </main>

        <footer className="px-4 sm:px-6 lg:px-8 py-5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          {isFa
            ? 'دیپلوی‌گیت · قابل استقرار رایگان روی Vercel · ذخیره‌سازی محلی پروژه‌ها با امکان خروجی پشتیبان'
            : 'DeployGate · Ready for free Vercel deployment · Local-first projects with JSON backup export'}
        </footer>
      </div>
    </div>
  );
}
