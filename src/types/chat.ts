export type ProviderId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'openrouter'
  | 'xai'
  | 'deepseek'
  | 'groq'
  | 'custom'
  | 'demo';

export type ThinkingEffort = 'off' | 'low' | 'medium' | 'high' | 'max';

export type ThemePresetId = 'chatgpt' | 'claude' | 'gemini' | 'neon' | 'midnight' | 'paper';
export type ColorMode = 'dark' | 'light' | 'system';
export type FontFamilyId = 'sans' | 'serif' | 'mono' | 'rounded';
export type FontSizeId = 'sm' | 'md' | 'lg';
export type DensityId = 'compact' | 'comfortable';
export type ConnectionMode = 'direct' | 'vercel-proxy';
export type PlanTier = 'BYOK' | 'Free' | 'Plus' | 'Pro' | 'Neon' | 'Team' | 'Enterprise';

export interface ModelInfo {
  id: string;
  name: string;
  provider: ProviderId;
  description: string;
  contextWindow: string;
  supportsVision: boolean;
  supportsThinking: boolean;
  thinkingFamily: 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'none';
  badge?: 'Flagship' | 'Fast' | 'Reasoning' | 'Free' | 'Custom' | 'Demo';
  isCustom?: boolean;
}

export interface Attachment {
  id: string;
  name: string;
  type: 'image' | 'text';
  mimeType: string;
  dataUrl?: string;
  textContent?: string;
  size: number;
}

export type SourceFileType = 'paste' | 'txt' | 'md' | 'pdf' | 'csv' | 'json';
export type SourceScope = 'chat' | 'project' | 'global';

export interface SourceItem {
  id: string;
  title: string;
  type: SourceFileType;
  content: string;
  charCount: number;
  tokenEstimate: number;
  enabled: boolean;
  scope: SourceScope;
  conversationId?: string;
  projectId?: string;
  pageCount?: number;
  createdAt: number;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  thinking?: string;
  attachments?: Attachment[];
  createdAt: number;
  modelId?: string;
  provider?: ProviderId;
  thinkingEffort?: ThinkingEffort;
  status: 'streaming' | 'done' | 'interrupted' | 'error';
  errorDetail?: string;
  tokenEstimate?: number;
  durationMs?: number;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  systemPrompt: string;
  createdAt: number;
  updatedAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  projectId: string | null;
  messages: Message[];
  modelId: string;
  thinkingEffort: ThinkingEffort;
  pinned: boolean;
  enabledPlugins: string[];
  createdAt: number;
  updatedAt: number;
}

export interface PluginConfig {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: 'Research' | 'Coding' | 'Study' | 'Formatting' | 'Custom';
  systemInstruction: string;
  builtInTool?: 'wikipedia' | 'calculator';
  isCustom?: boolean;
}

export interface ProviderConfig {
  apiKey: string;
  baseUrl?: string;
  planTier: PlanTier;
  customModels: string[];
  lastTestedOk?: boolean;
}

export interface NotificationSettings {
  browserNotify: boolean;
  soundChime: boolean;
  visualFlash: boolean;
}

export interface UserProfileSettings {
  displayName: string;
  avatarEmoji: string;
  signInMode: 'none' | 'local' | 'vault';
  optionalEmail: string;
  passcodeEnabled: boolean;
  passcodePin: string;
}

export interface AppSettings {
  themePreset: ThemePresetId;
  colorMode: ColorMode;
  accentColor: string;
  fontFamily: FontFamilyId;
  fontSize: FontSizeId;
  density: DensityId;
  connectionMode: ConnectionMode;
  defaultModelId: string;
  defaultThinkingEffort: ThinkingEffort;
  temperature: number;
  maxTokens: number;
  globalSystemPrompt: string;
  streamResponses: boolean;
  autoGenerateTitles: boolean;
  sendOnEnter: boolean;
  autoScroll: boolean;
  showThinkingByDefault: boolean;
  showTokenStats: boolean;
  showTimestamps: boolean;
  notifications: NotificationSettings;
  profile: UserProfileSettings;
  providers: Record<ProviderId, ProviderConfig>;
  hiddenModelIds: string[];
  globalPluginIds: string[];
}
