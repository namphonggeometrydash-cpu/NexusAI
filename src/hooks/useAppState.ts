import { useCallback, useEffect, useMemo, useState } from 'react';
import { BUILTIN_MODELS, DEFAULT_PROVIDERS, PROVIDER_META } from '../data/models';
import { BUILTIN_PLUGINS } from '../data/plugins';
import { FONT_FAMILY_MAP, FONT_SIZE_MAP, THEME_PRESETS, hexToRgba } from '../data/themes';
import {
  AppSettings,
  Conversation,
  ModelInfo,
  PluginConfig,
  Project,
  ProviderId,
  SourceItem,
  ThinkingEffort,
} from '../types/chat';
import { safeReadJSON, safeWriteJSON } from '../utils/safeStorage';
import { createId, estimateTokens } from '../utils/tokens';

const STORAGE_KEYS = {
  conversations: 'nexus_ai_conversations_v1',
  projects: 'nexus_ai_projects_v1',
  sources: 'nexus_ai_sources_v1',
  settings: 'nexus_ai_settings_v1',
  customPlugins: 'nexus_ai_custom_plugins_v1',
  activeConvId: 'nexus_ai_active_conv_v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  themePreset: 'gemini',
  colorMode: 'dark',
  accentColor: '#4f86f7',
  fontFamily: 'sans',
  fontSize: 'md',
  density: 'comfortable',
  connectionMode: 'direct',
  defaultModelId: 'demo-assistant',
  defaultThinkingEffort: 'medium',
  temperature: 0.7,
  maxTokens: 4096,
  globalSystemPrompt: '',
  streamResponses: true,
  autoGenerateTitles: true,
  sendOnEnter: true,
  autoScroll: true,
  showThinkingByDefault: false,
  showTokenStats: true,
  showTimestamps: false,
  notifications: {
    browserNotify: false,
    soundChime: false,
    visualFlash: true,
  },
  profile: {
    displayName: 'Guest User',
    avatarEmoji: '✨',
    signInMode: 'none',
    optionalEmail: '',
    passcodeEnabled: false,
    passcodePin: '',
  },
  providers: DEFAULT_PROVIDERS,
  hiddenModelIds: [],
  globalPluginIds: ['strict-sources'],
};

function createStarterConversation(
  modelId: string,
  thinkingEffort: ThinkingEffort,
  projectId: string | null = null,
  enabledPlugins: string[] = ['strict-sources']
): Conversation {
  const now = Date.now();
  return {
    id: createId('chat'),
    title: 'New Conversation',
    projectId,
    messages: [],
    modelId,
    thinkingEffort,
    pinned: false,
    enabledPlugins,
    createdAt: now,
    updatedAt: now,
  };
}

function mergeSettings(raw: Partial<AppSettings> | null): AppSettings {
  if (!raw) return DEFAULT_SETTINGS;
  const mergedProviders = { ...DEFAULT_PROVIDERS };
  if (raw.providers) {
    (Object.keys(DEFAULT_PROVIDERS) as ProviderId[]).forEach((pid) => {
      mergedProviders[pid] = {
        ...DEFAULT_PROVIDERS[pid],
        ...(raw.providers?.[pid] || {}),
        customModels: raw.providers?.[pid]?.customModels || [],
      };
    });
  }

  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    notifications: {
      ...DEFAULT_SETTINGS.notifications,
      ...(raw.notifications || {}),
    },
    profile: {
      ...DEFAULT_SETTINGS.profile,
      ...(raw.profile || {}),
    },
    providers: mergedProviders,
    hiddenModelIds: raw.hiddenModelIds || [],
    globalPluginIds: raw.globalPluginIds || DEFAULT_SETTINGS.globalPluginIds,
  };
}

export function useAppState() {
  const [settings, setSettings] = useState<AppSettings>(() =>
    mergeSettings(safeReadJSON<Partial<AppSettings> | null>(STORAGE_KEYS.settings, null))
  );

  const [projects, setProjects] = useState<Project[]>(() =>
    safeReadJSON<Project[]>(STORAGE_KEYS.projects, [])
  );

  const [sources, setSources] = useState<SourceItem[]>(() =>
    safeReadJSON<SourceItem[]>(STORAGE_KEYS.sources, [])
  );

  const [customPlugins, setCustomPlugins] = useState<PluginConfig[]>(() =>
    safeReadJSON<PluginConfig[]>(STORAGE_KEYS.customPlugins, [])
  );

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const saved = safeReadJSON<Conversation[]>(STORAGE_KEYS.conversations, []);
    if (saved.length > 0) {
      // Ensure any interrupted/stuck streaming message from previous session is closed cleanly
      return saved.map((c) => ({
        ...c,
        messages: c.messages.map((m) =>
          m.status === 'streaming' ? { ...m, status: 'interrupted' as const } : m
        ),
      }));
    }
    return [
      createStarterConversation(
        settings.defaultModelId,
        settings.defaultThinkingEffort,
        null,
        settings.globalPluginIds
      ),
    ];
  });

  const [activeConversationId, setActiveConversationId] = useState<string>(() => {
    const storedId = safeReadJSON<string | null>(STORAGE_KEYS.activeConvId, null);
    if (storedId && conversations.some((c) => c.id === storedId)) return storedId;
    return conversations[0]?.id || '';
  });

  // Persist to safeStorage
  useEffect(() => {
    safeWriteJSON(STORAGE_KEYS.settings, settings);
  }, [settings]);

  useEffect(() => {
    safeWriteJSON(STORAGE_KEYS.projects, projects);
  }, [projects]);

  useEffect(() => {
    safeWriteJSON(STORAGE_KEYS.sources, sources);
  }, [sources]);

  useEffect(() => {
    safeWriteJSON(STORAGE_KEYS.customPlugins, customPlugins);
  }, [customPlugins]);

  useEffect(() => {
    safeWriteJSON(STORAGE_KEYS.conversations, conversations);
  }, [conversations]);

  useEffect(() => {
    safeWriteJSON(STORAGE_KEYS.activeConvId, activeConversationId);
  }, [activeConversationId]);

  // Apply CSS Theme variables & Typography dynamically
  useEffect(() => {
    const root = document.documentElement;
    const palette = THEME_PRESETS[settings.themePreset] || THEME_PRESETS.gemini;
    let resolvedMode: 'dark' | 'light' = 'dark';
    if (settings.colorMode === 'system') {
      resolvedMode = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    } else {
      resolvedMode = settings.colorMode;
    }

    const vars = resolvedMode === 'light' ? palette.light : palette.dark;
    Object.entries(vars).forEach(([k, v]) => {
      root.style.setProperty(k, v);
    });

    root.setAttribute('data-color-mode', resolvedMode);
    root.style.setProperty('--accent', settings.accentColor);
    root.style.setProperty('--accent-soft', hexToRgba(settings.accentColor, resolvedMode === 'light' ? 0.12 : 0.17));
    root.style.setProperty('--accent-ring', hexToRgba(settings.accentColor, 0.42));
    root.style.setProperty(
      '--app-font-family',
      FONT_FAMILY_MAP[settings.fontFamily]?.stack || FONT_FAMILY_MAP.sans.stack
    );
    root.style.setProperty(
      '--app-font-size',
      FONT_SIZE_MAP[settings.fontSize]?.px || FONT_SIZE_MAP.md.px
    );
  }, [
    settings.themePreset,
    settings.colorMode,
    settings.accentColor,
    settings.fontFamily,
    settings.fontSize,
  ]);

  // Listen to OS color scheme changes when set to 'system'
  useEffect(() => {
    if (settings.colorMode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const handler = () => {
      const root = document.documentElement;
      const palette = THEME_PRESETS[settings.themePreset] || THEME_PRESETS.gemini;
      const mode = mq.matches ? 'light' : 'dark';
      Object.entries(mode === 'light' ? palette.light : palette.dark).forEach(([k, v]) =>
        root.style.setProperty(k, v)
      );
      root.setAttribute('data-color-mode', mode);
    };
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, [settings.colorMode, settings.themePreset]);

  // Combine built-in models + user custom/imported models per provider
  const allModels = useMemo<ModelInfo[]>(() => {
    const models: ModelInfo[] = [...BUILTIN_MODELS];
    (Object.keys(settings.providers) as ProviderId[]).forEach((pid) => {
      const customList = settings.providers[pid]?.customModels || [];
      for (const rawId of customList) {
        const id = rawId.trim();
        if (!id || models.some((m) => m.id === id && m.provider === pid)) continue;
        const lower = id.toLowerCase();
        const supportsThinking =
          lower.includes('thinking') ||
          lower.includes('reason') ||
          lower.includes('r1') ||
          lower.startsWith('o1') ||
          lower.startsWith('o3') ||
          lower.startsWith('o4') ||
          lower.startsWith('gpt-5') ||
          lower.includes('gemini-2.5') ||
          lower.includes('gemini-3') ||
          lower.includes('claude-3-7') ||
          lower.includes('claude-sonnet-4') ||
          lower.includes('claude-opus-4');

        models.push({
          id,
          name: id,
          provider: pid,
          description: `Custom imported ${PROVIDER_META[pid].shortName} model`,
          contextWindow: 'Custom',
          supportsVision: !lower.includes('reasoner') && !lower.includes('r1'),
          supportsThinking,
          thinkingFamily:
            pid === 'gemini'
              ? 'gemini'
              : pid === 'anthropic'
                ? 'anthropic'
                : pid === 'openai'
                  ? 'openai'
                  : 'openrouter',
          badge: 'Custom',
          isCustom: true,
        });
      }
    });
    return models;
  }, [settings.providers]);

  const visibleModels = useMemo(
    () => allModels.filter((m) => !settings.hiddenModelIds.includes(`${m.provider}:${m.id}`)),
    [allModels, settings.hiddenModelIds]
  );

  const allPlugins = useMemo(
    () => [...BUILTIN_PLUGINS, ...customPlugins],
    [customPlugins]
  );

  const activeConversation = useMemo(() => {
    return (
      conversations.find((c) => c.id === activeConversationId) ||
      conversations[0] ||
      null
    );
  }, [conversations, activeConversationId]);

  const activeProject = useMemo(() => {
    if (!activeConversation?.projectId) return null;
    return projects.find((p) => p.id === activeConversation.projectId) || null;
  }, [projects, activeConversation]);

  // Sources applicable to the active conversation (chat-scoped for this chat + project-scoped + global)
  const relevantSources = useMemo(() => {
    if (!activeConversation) return sources.filter((s) => s.scope === 'global');
    return sources.filter((s) => {
      if (s.scope === 'global') return true;
      if (s.scope === 'project' && activeConversation.projectId) {
        return s.projectId === activeConversation.projectId;
      }
      if (s.scope === 'chat') {
        return s.conversationId === activeConversation.id;
      }
      return false;
    });
  }, [sources, activeConversation]);

  const activeSources = useMemo(
    () => relevantSources.filter((s) => s.enabled),
    [relevantSources]
  );

  const createNewConversation = useCallback(
    (projectId: string | null = null) => {
      const next = createStarterConversation(
        settings.defaultModelId,
        settings.defaultThinkingEffort,
        projectId,
        [...settings.globalPluginIds]
      );
      setConversations((prev) => [next, ...prev]);
      setActiveConversationId(next.id);
      return next.id;
    },
    [settings.defaultModelId, settings.defaultThinkingEffort, settings.globalPluginIds]
  );

  const deleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const remaining = prev.filter((c) => c.id !== id);
        if (remaining.length === 0) {
          const fresh = createStarterConversation(
            settings.defaultModelId,
            settings.defaultThinkingEffort,
            null,
            [...settings.globalPluginIds]
          );
          setActiveConversationId(fresh.id);
          return [fresh];
        }
        if (activeConversationId === id) {
          setActiveConversationId(remaining[0].id);
        }
        return remaining;
      });
      // Clean up chat-only sources attached to deleted chat
      setSources((prev) => prev.filter((s) => !(s.scope === 'chat' && s.conversationId === id)));
    },
    [
      activeConversationId,
      settings.defaultModelId,
      settings.defaultThinkingEffort,
      settings.globalPluginIds,
    ]
  );

  const updateConversation = useCallback((id: string, updater: (c: Conversation) => Conversation) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? updater(c) : c)));
  }, []);

  const addSource = useCallback(
    (input: {
      title: string;
      type: SourceItem['type'];
      content: string;
      scope: SourceItem['scope'];
      pageCount?: number;
    }) => {
      const trimmed = input.content.trim();
      const item: SourceItem = {
        id: createId('src'),
        title: input.title.trim() || 'Untitled Source',
        type: input.type,
        content: trimmed,
        charCount: trimmed.length,
        tokenEstimate: estimateTokens(trimmed),
        enabled: true,
        scope: input.scope,
        conversationId: input.scope === 'chat' ? activeConversation?.id : undefined,
        projectId:
          input.scope === 'project' ? activeConversation?.projectId || undefined : undefined,
        pageCount: input.pageCount,
        createdAt: Date.now(),
      };
      setSources((prev) => [item, ...prev]);
      return item;
    },
    [activeConversation?.id, activeConversation?.projectId]
  );

  const toggleSource = useCallback((id: string) => {
    setSources((prev) => prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)));
  }, []);

  const updateSource = useCallback((id: string, patch: Partial<SourceItem>) => {
    setSources((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const content = patch.content !== undefined ? patch.content : s.content;
        return {
          ...s,
          ...patch,
          content,
          charCount: content.length,
          tokenEstimate: estimateTokens(content),
        };
      })
    );
  }, []);

  const deleteSource = useCallback((id: string) => {
    setSources((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const createProject = useCallback((input: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = Date.now();
    const project: Project = {
      ...input,
      id: createId('proj'),
      createdAt: now,
      updatedAt: now,
    };
    setProjects((prev) => [project, ...prev]);
    return project;
  }, []);

  const updateProject = useCallback((id: string, patch: Partial<Project>) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p))
    );
  }, []);

  const deleteProject = useCallback((id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
    setConversations((prev) =>
      prev.map((c) => (c.projectId === id ? { ...c, projectId: null } : c))
    );
    setSources((prev) =>
      prev.map((s) => (s.scope === 'project' && s.projectId === id ? { ...s, scope: 'global', projectId: undefined } : s))
    );
  }, []);

  const exportAllData = useCallback(() => {
    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        conversations,
        projects,
        sources,
        customPlugins,
        settings,
      },
      null,
      2
    );
  }, [conversations, projects, sources, customPlugins, settings]);

  const importAllData = useCallback((jsonString: string) => {
    const parsed = JSON.parse(jsonString) as {
      conversations?: Conversation[];
      projects?: Project[];
      sources?: SourceItem[];
      customPlugins?: PluginConfig[];
      settings?: Partial<AppSettings>;
    };
    if (Array.isArray(parsed.projects)) setProjects(parsed.projects);
    if (Array.isArray(parsed.sources)) setSources(parsed.sources);
    if (Array.isArray(parsed.customPlugins)) setCustomPlugins(parsed.customPlugins);
    if (parsed.settings) setSettings(mergeSettings(parsed.settings));
    if (Array.isArray(parsed.conversations) && parsed.conversations.length > 0) {
      setConversations(parsed.conversations);
      setActiveConversationId(parsed.conversations[0].id);
    }
  }, []);

  const clearAllChats = useCallback(() => {
    const fresh = createStarterConversation(
      settings.defaultModelId,
      settings.defaultThinkingEffort,
      null,
      [...settings.globalPluginIds]
    );
    setConversations([fresh]);
    setActiveConversationId(fresh.id);
    setSources((prev) => prev.filter((s) => s.scope !== 'chat'));
  }, [settings.defaultModelId, settings.defaultThinkingEffort, settings.globalPluginIds]);

  const factoryReset = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    setProjects([]);
    setSources([]);
    setCustomPlugins([]);
    const fresh = createStarterConversation('demo-assistant', 'medium', null, ['strict-sources']);
    setConversations([fresh]);
    setActiveConversationId(fresh.id);
  }, []);

  return {
    settings,
    setSettings,
    projects,
    createProject,
    updateProject,
    deleteProject,
    sources,
    relevantSources,
    activeSources,
    addSource,
    toggleSource,
    updateSource,
    deleteSource,
    conversations,
    activeConversation,
    activeConversationId,
    setActiveConversationId,
    activeProject,
    createNewConversation,
    deleteConversation,
    updateConversation,
    allModels,
    visibleModels,
    allPlugins,
    customPlugins,
    setCustomPlugins,
    exportAllData,
    importAllData,
    clearAllChats,
    factoryReset,
  };
}
