export type ToolSuite =
  | 'image'
  | 'pdf'
  | 'text'
  | 'developer'
  | 'student'
  | 'calculators'
  | 'web'
  | 'design'
  | 'security'
  | 'data'
  | 'writing'
  | 'utility'
  | 'everyday'
  | 'kit';

export type ToolCategory =
  | 'Calculators'
  | 'Converters'
  | 'Generators'
  | 'Text Tools'
  | 'Developer Tools';

export interface FAQItem {
  question: string;
  answer: string;
}

export interface ToolExample {
  input: string;
  output: string;
  note?: string;
}

export interface ToolDefinition {
  id: string;
  slug: string;
  name: string;
  description: string;
  suite: ToolSuite;
  category?: ToolCategory | string;
  keywords: string[];
  synonyms?: string[];
  /** Extra search aliases. Optional; search falls back to keywords and synonyms. */
  aliases?: string[];
  /** Optional search tags for grouping and discovery. */
  tags?: string[];
  icon: string;
  illustration?: string;
  popular?: boolean;
  featured?: boolean;
  isLocal?: boolean;
  requiresServer?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  whatItDoes?: string[];
  howToUse?: string[];
  example?: ToolExample;
  howItWorks?: string;
  privacyInfo?: string;
  faqs?: FAQItem[];
  relatedSlugs?: string[];
  guideSlugs?: string[];
  useCases?: string[];
  limitations?: string[];
  status?: 'active' | 'disabled' | 'archived';
  visible?: boolean;
}

export interface SuiteInfo {
  id: ToolSuite;
  order?: number;
  name: string;
  icon: string;
  description: string;
  gradient: string;
  accentColor: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
  badgeBg: string;
  visible?: boolean;
}

export interface WorkflowStep {
  toolSlug: string;
  name: string;
  description: string;
  inputHint: string;
  outputHint: string;
}

export interface WorkflowDefinition {
  id: string;
  title: string;
  description: string;
  category: ToolSuite;
  icon: string;
  steps: WorkflowStep[];
  estimatedTime: string;
}

export type ThemeId = 'amoled' | 'dark' | 'light' | 'system';
export type FontSizeId = 'sm' | 'md' | 'lg';
export type { PerformancePreference, PerformanceMode } from './perf/performanceMode';

export interface UserSettings {
  theme: ThemeId;
  accentColor: string;
  fontSize: FontSizeId;
  animations: boolean;
  compactMode: boolean;
  defaultSuite: ToolSuite | 'all';
  autoDownload: boolean;
  keepHistory: boolean;
  confirmBeforeClearing: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  soundEffects?: boolean;
  ambientLighting?: boolean;
  /** Automatic by default. Users can force LOW, BALANCED or FULL in Settings. */
  performanceMode?: import('./perf/performanceMode').PerformancePreference;
  /** Mobile: show the bottom navigation dock (the drawer stays reachable from the top bar). */
  bottomNav?: boolean;
  /** Mobile: show count badges on the bottom dock. */
  dockBadges?: boolean;
  /** Search: keep recent search queries on this device. */
  keepSearchHistory?: boolean;
}

export interface RecentToolItem {
  slug: string;
  name: string;
  suite: ToolSuite;
  icon: string;
  lastUsed: number;
}

export interface ClipboardSnippet {
  id: string;
  title: string;
  content: string;
  category: 'Code' | 'Text' | 'Links' | 'Prompts' | 'Other';
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ToolCollection {
  id: string;
  name: string;
  description: string;
  toolSlugs: string[];
  createdAt: number;
}

export interface WorkspaceWidgetConfig {
  id: 'welcome' | 'favorites' | 'recent' | 'quick-launch' | 'stats' | 'collections' | 'workflows';
  label: string;
  visible: boolean;
}

export interface FocusSessionRecord {
  id: string;
  mode: 'pomodoro' | 'countdown' | 'stopwatch';
  label: string;
  durationSeconds: number;
  completedAt: number;
}

export type MiniAppId = 'calculator' | 'notes' | 'timer' | 'color' | 'converter' | 'stopwatch' | 'scratchpad';

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'error';
  timestamp: number;
  read: boolean;
}
