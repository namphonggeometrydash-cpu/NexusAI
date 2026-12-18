import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChatArea } from './components/ChatArea';
import { ChatComposer } from './components/ChatComposer';
import { HeaderBar } from './components/HeaderBar';
import { PasscodeModal } from './components/PasscodeModal';
import { PluginsModal } from './components/PluginsModal';
import { ProjectModal } from './components/ProjectModal';
import { SettingsModal, SettingsTab } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { SourcesDrawer } from './components/SourcesDrawer';
import { useAppState } from './hooks/useAppState';
import { streamChatResponse } from './services/aiClient';
import { Attachment, Conversation, Message, Project, ThinkingEffort } from './types/chat';
import { playCompletionChime, sendBrowserNotificationSafe } from './utils/notifications';
import { runEnabledPluginTools } from './utils/pluginTools';
import { createId, estimateTokens } from './utils/tokens';

const EFFORT_CYCLE: ThinkingEffort[] = ['off', 'low', 'medium', 'high', 'max'];

export function App() {
  const {
    settings,
    setSettings,
    projects,
    createProject,
    updateProject,
    deleteProject,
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
    setCustomPlugins,
    exportAllData,
    importAllData,
    clearAllChats,
    factoryReset,
  } = useAppState();

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [sourcesOpen, setSourcesOpen] = useState<boolean>(false);
  const [pluginsOpen, setPluginsOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('keys');
  const [projectModalOpen, setProjectModalOpen] = useState<boolean>(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [selectedProjectFilter, setSelectedProjectFilter] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [quickDraft, setQuickDraft] = useState<string>('');
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => !settings.profile.passcodeEnabled);

  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3000);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        createNewConversation(selectedProjectFilter);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [createNewConversation, selectedProjectFilter]);

  const currentModel = useMemo(() => {
    const targetId = activeConversation?.modelId || settings.defaultModelId;
    return visibleModels.find((m) => m.id === targetId) || visibleModels[0] || allModels[0];
  }, [activeConversation?.modelId, settings.defaultModelId, visibleModels, allModels]);

  const currentThinkingEffort: ThinkingEffort =
    activeConversation?.thinkingEffort || settings.defaultThinkingEffort;

  const isActiveStreaming = useMemo(
    () => Boolean(activeConversation?.messages.some((m) => m.status === 'streaming')),
    [activeConversation]
  );

  const activePluginObjects = useMemo(() => {
    const ids = activeConversation?.enabledPlugins || settings.globalPluginIds;
    return allPlugins.filter((p) => ids.includes(p.id));
  }, [activeConversation?.enabledPlugins, settings.globalPluginIds, allPlugins]);

  const activeSourcesTokens = useMemo(
    () => activeSources.reduce((sum, s) => sum + s.tokenEstimate, 0),
    [activeSources]
  );

  const buildSystemPrompt = useCallback(
    (pluginToolOutput: string) => {
      const blocks: string[] = [];

      if (settings.globalSystemPrompt.trim()) {
        blocks.push(settings.globalSystemPrompt.trim());
      }
      if (activeProject?.systemPrompt?.trim()) {
        blocks.push(`[Project Instructions: ${activeProject.name}]\n${activeProject.systemPrompt.trim()}`);
      }
      if (activePluginObjects.length > 0) {
        blocks.push(
          `[Active Plugins]\n${activePluginObjects
            .map((p) => `- ${p.name}: ${p.systemInstruction}`)
            .join('\n')}`
        );
      }
      if (activeSources.length > 0) {
        const sourceText = activeSources
          .map(
            (s) =>
              `=== [Source: ${s.title}] (${s.type.toUpperCase()}) ===\n${s.content.slice(0, 120000)}`
          )
          .join('\n\n');
        blocks.push(
          `[Knowledge Base Sources — Use these documents to answer accurately and cite [Source: Title] when referencing them]\n\n${sourceText}`
        );
      }
      if (pluginToolOutput.trim()) {
        blocks.push(`[Plugin Tool Context]\n${pluginToolOutput.trim()}`);
      }

      return blocks.join('\n\n');
    },
    [settings.globalSystemPrompt, activeProject, activePluginObjects, activeSources]
  );

  const runAssistantStream = useCallback(
    async (
      conv: Conversation,
      historyBeforeAssistant: Message[],
      assistantMsgId: string,
      overrideSettings?: typeof settings,
      overrideModelId?: string
    ) => {
      const activeSettings = overrideSettings || settings;
      const modelToUse =
        visibleModels.find((m) => m.id === (overrideModelId || conv.modelId)) ||
        allModels.find((m) => m.id === (overrideModelId || conv.modelId)) ||
        currentModel;

      const controller = new AbortController();
      abortControllersRef.current.set(conv.id, controller);
      const startedAt = Date.now();

      try {
        const lastUserText =
          [...historyBeforeAssistant].reverse().find((m) => m.role === 'user')?.content || '';
        const toolContext = await runEnabledPluginTools(
          lastUserText,
          activePluginObjects,
          controller.signal
        );
        const systemPrompt = buildSystemPrompt(toolContext);

        await streamChatResponse({
          model: modelToUse,
          messages: historyBeforeAssistant,
          systemPrompt,
          thinkingEffort: conv.thinkingEffort,
          settings: activeSettings,
          activeSourcesSummary: activeSources.map((s) => s.title),
          signal: controller.signal,
          callbacks: {
            onDelta: (delta) => {
              updateConversation(conv.id, (c) => ({
                ...c,
                updatedAt: Date.now(),
                messages: c.messages.map((m) => {
                  if (m.id !== assistantMsgId) return m;
                  return {
                    ...m,
                    thinking: delta.thinking
                      ? `${m.thinking || ''}${delta.thinking}`
                      : m.thinking,
                    content: delta.content ? `${m.content}${delta.content}` : m.content,
                  };
                }),
              }));
            },
          },
        });

        const elapsed = Date.now() - startedAt;
        updateConversation(conv.id, (c) => ({
          ...c,
          updatedAt: Date.now(),
          messages: c.messages.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  status: 'done',
                  durationMs: elapsed,
                  tokenEstimate: estimateTokens(m.content),
                }
              : m
          ),
        }));

        if (activeSettings.notifications.soundChime) {
          playCompletionChime();
        }
        if (activeSettings.notifications.browserNotify) {
          sendBrowserNotificationSafe(
            `${modelToUse.name} finished`,
            'Your AI response is ready.'
          );
        }
        if (activeSettings.notifications.visualFlash && elapsed > 3000) {
          showToast(`${modelToUse.name} finished in ${(elapsed / 1000).toFixed(1)}s`);
        }
      } catch (err) {
        const isAbort = err instanceof DOMException && err.name === 'AbortError';
        const elapsed = Date.now() - startedAt;

        updateConversation(conv.id, (c) => ({
          ...c,
          updatedAt: Date.now(),
          messages: c.messages.map((m) => {
            if (m.id !== assistantMsgId) return m;
            if (isAbort) {
              return { ...m, status: 'interrupted', durationMs: elapsed };
            }
            return {
              ...m,
              status: 'error',
              durationMs: elapsed,
              errorDetail: err instanceof Error ? err.message : 'Unknown error occurred.',
            };
          }),
        }));
      } finally {
        abortControllersRef.current.delete(conv.id);
      }
    },
    [
      settings,
      visibleModels,
      allModels,
      currentModel,
      activePluginObjects,
      buildSystemPrompt,
      activeSources,
      updateConversation,
      showToast,
    ]
  );

  const handleStopStream = useCallback(() => {
    if (!activeConversation) return;
    const ctrl = abortControllersRef.current.get(activeConversation.id);
    if (ctrl) {
      ctrl.abort();
    }
  }, [activeConversation]);

  const handleSend = useCallback(
    (text: string, attachments: Attachment[]) => {
      if (!activeConversation || isActiveStreaming) return;

      const userMsg: Message = {
        id: createId('msg'),
        role: 'user',
        content: text,
        attachments: attachments.length > 0 ? attachments : undefined,
        createdAt: Date.now(),
        status: 'done',
      };

      const assistantMsg: Message = {
        id: createId('msg'),
        role: 'assistant',
        content: '',
        thinking: '',
        createdAt: Date.now(),
        modelId: currentModel.id,
        provider: currentModel.provider,
        thinkingEffort: currentThinkingEffort,
        status: 'streaming',
      };

      const shouldAutoTitle =
        settings.autoGenerateTitles &&
        activeConversation.messages.length === 0 &&
        text.trim().length > 0;
      const autoTitle = shouldAutoTitle
        ? text.trim().replace(/\s+/g, ' ').slice(0, 44) + (text.trim().length > 44 ? '…' : '')
        : activeConversation.title;

      const nextHistory = [...activeConversation.messages, userMsg];

      updateConversation(activeConversation.id, (c) => ({
        ...c,
        title: autoTitle,
        modelId: currentModel.id,
        thinkingEffort: currentThinkingEffort,
        updatedAt: Date.now(),
        messages: [...nextHistory, assistantMsg],
      }));

      void runAssistantStream(
        {
          ...activeConversation,
          title: autoTitle,
          modelId: currentModel.id,
          thinkingEffort: currentThinkingEffort,
        },
        nextHistory,
        assistantMsg.id
      );
    },
    [
      activeConversation,
      isActiveStreaming,
      currentModel,
      currentThinkingEffort,
      settings.autoGenerateTitles,
      updateConversation,
      runAssistantStream,
    ]
  );

  const handleRegenerateMessage = useCallback(
    (assistantMsgId: string) => {
      if (!activeConversation || isActiveStreaming) return;
      const idx = activeConversation.messages.findIndex((m) => m.id === assistantMsgId);
      if (idx === -1) return;

      const historyBefore = activeConversation.messages.slice(0, idx);
      const freshAssistant: Message = {
        id: createId('msg'),
        role: 'assistant',
        content: '',
        thinking: '',
        createdAt: Date.now(),
        modelId: currentModel.id,
        provider: currentModel.provider,
        thinkingEffort: currentThinkingEffort,
        status: 'streaming',
      };

      updateConversation(activeConversation.id, (c) => ({
        ...c,
        updatedAt: Date.now(),
        messages: [...historyBefore, freshAssistant],
      }));

      void runAssistantStream(activeConversation, historyBefore, freshAssistant.id);
    },
    [
      activeConversation,
      isActiveStreaming,
      currentModel,
      currentThinkingEffort,
      updateConversation,
      runAssistantStream,
    ]
  );

  const handleEditUserMessage = useCallback(
    (msgId: string, newContent: string) => {
      if (!activeConversation || isActiveStreaming) return;
      const idx = activeConversation.messages.findIndex((m) => m.id === msgId);
      if (idx === -1) return;

      const updatedUser: Message = {
        ...activeConversation.messages[idx],
        content: newContent,
        createdAt: Date.now(),
      };
      const historyBefore = [...activeConversation.messages.slice(0, idx), updatedUser];
      const freshAssistant: Message = {
        id: createId('msg'),
        role: 'assistant',
        content: '',
        thinking: '',
        createdAt: Date.now(),
        modelId: currentModel.id,
        provider: currentModel.provider,
        thinkingEffort: currentThinkingEffort,
        status: 'streaming',
      };

      updateConversation(activeConversation.id, (c) => ({
        ...c,
        updatedAt: Date.now(),
        messages: [...historyBefore, freshAssistant],
      }));

      void runAssistantStream(activeConversation, historyBefore, freshAssistant.id);
    },
    [
      activeConversation,
      isActiveStreaming,
      currentModel,
      currentThinkingEffort,
      updateConversation,
      runAssistantStream,
    ]
  );

  const handleDeleteMessage = useCallback(
    (msgId: string) => {
      if (!activeConversation) return;
      updateConversation(activeConversation.id, (c) => ({
        ...c,
        messages: c.messages.filter((m) => m.id !== msgId),
      }));
    },
    [activeConversation, updateConversation]
  );

  const handleEnableProxyAndRetry = useCallback(
    (assistantMsgId: string) => {
      if (!activeConversation || isActiveStreaming) return;
      const nextSettings = { ...settings, connectionMode: 'vercel-proxy' as const };
      setSettings(nextSettings);
      showToast('Switched to Vercel Same-Origin Proxy (/api/proxy)');

      const idx = activeConversation.messages.findIndex((m) => m.id === assistantMsgId);
      if (idx === -1) return;
      const historyBefore = activeConversation.messages.slice(0, idx);
      const freshAssistant: Message = {
        id: createId('msg'),
        role: 'assistant',
        content: '',
        thinking: '',
        createdAt: Date.now(),
        modelId: currentModel.id,
        provider: currentModel.provider,
        thinkingEffort: currentThinkingEffort,
        status: 'streaming',
      };

      updateConversation(activeConversation.id, (c) => ({
        ...c,
        messages: [...historyBefore, freshAssistant],
      }));

      void runAssistantStream(activeConversation, historyBefore, freshAssistant.id, nextSettings);
    },
    [
      activeConversation,
      isActiveStreaming,
      settings,
      setSettings,
      showToast,
      currentModel,
      currentThinkingEffort,
      updateConversation,
      runAssistantStream,
    ]
  );

  const handleSwitchToDemoAndRetry = useCallback(
    (assistantMsgId: string) => {
      if (!activeConversation || isActiveStreaming) return;
      const idx = activeConversation.messages.findIndex((m) => m.id === assistantMsgId);
      if (idx === -1) return;
      const historyBefore = activeConversation.messages.slice(0, idx);
      const freshAssistant: Message = {
        id: createId('msg'),
        role: 'assistant',
        content: '',
        thinking: '',
        createdAt: Date.now(),
        modelId: 'demo-assistant',
        provider: 'demo',
        thinkingEffort: currentThinkingEffort,
        status: 'streaming',
      };

      updateConversation(activeConversation.id, (c) => ({
        ...c,
        modelId: 'demo-assistant',
        messages: [...historyBefore, freshAssistant],
      }));

      void runAssistantStream(
        { ...activeConversation, modelId: 'demo-assistant' },
        historyBefore,
        freshAssistant.id,
        undefined,
        'demo-assistant'
      );
    },
    [
      activeConversation,
      isActiveStreaming,
      currentThinkingEffort,
      updateConversation,
      runAssistantStream,
    ]
  );

  const handleSelectModel = (modelId: string) => {
    if (!activeConversation) return;
    updateConversation(activeConversation.id, (c) => ({ ...c, modelId }));
  };

  const handleChangeThinkingEffort = (effort: ThinkingEffort) => {
    if (!activeConversation) return;
    updateConversation(activeConversation.id, (c) => ({ ...c, thinkingEffort: effort }));
  };

  const handleCycleThinking = () => {
    const idx = EFFORT_CYCLE.indexOf(currentThinkingEffort);
    const next = EFFORT_CYCLE[(idx + 1) % EFFORT_CYCLE.length];
    handleChangeThinkingEffort(next);
  };

  const handleTogglePluginForChat = (pluginId: string) => {
    if (!activeConversation) return;
    updateConversation(activeConversation.id, (c) => {
      const exists = c.enabledPlugins.includes(pluginId);
      const next = exists
        ? c.enabledPlugins.filter((id) => id !== pluginId)
        : [...c.enabledPlugins, pluginId];
      return { ...c, enabledPlugins: next };
    });
  };

  if (settings.profile.passcodeEnabled && settings.profile.passcodePin && !isUnlocked) {
    return (
      <PasscodeModal
        expectedPin={settings.profile.passcodePin}
        onUnlock={() => setIsUnlocked(true)}
      />
    );
  }

  return (
    <div
      className="flex h-dvh w-full overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-app)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Left Sidebar */}
      <Sidebar
        open={sidebarOpen}
        onCloseMobile={() => {
          if (window.innerWidth < 1024) setSidebarOpen(false);
        }}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={(id) => setActiveConversationId(id)}
        onNewConversation={(projId) =>
          createNewConversation(projId !== undefined ? projId : selectedProjectFilter)
        }
        onDeleteConversation={deleteConversation}
        onUpdateConversation={updateConversation}
        projects={projects}
        selectedProjectFilter={selectedProjectFilter}
        onSelectProjectFilter={setSelectedProjectFilter}
        onOpenNewProject={() => {
          setEditingProject(null);
          setProjectModalOpen(true);
        }}
        onEditProject={(proj) => {
          setEditingProject(proj);
          setProjectModalOpen(true);
        }}
        onDeleteProject={(id) => {
          if (selectedProjectFilter === id) setSelectedProjectFilter(null);
          deleteProject(id);
        }}
        activePluginCount={activePluginObjects.length}
        onOpenPlugins={() => setPluginsOpen(true)}
        onOpenSettings={(tab) => {
          setSettingsTab((tab as SettingsTab) || 'keys');
          setSettingsOpen(true);
        }}
        settings={settings}
      />

      {/* Main Chat Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <HeaderBar
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((o) => !o)}
          models={visibleModels}
          selectedModelId={currentModel?.id || 'demo-assistant'}
          onSelectModel={handleSelectModel}
          thinkingEffort={currentThinkingEffort}
          onChangeThinkingEffort={handleChangeThinkingEffort}
          settings={settings}
          activeProject={activeProject}
          sourcesOpen={sourcesOpen}
          onToggleSources={() => setSourcesOpen((o) => !o)}
          activeSourcesCount={activeSources.length}
          onNewChat={() => createNewConversation(selectedProjectFilter)}
          onOpenApiSettings={() => {
            setSettingsTab('keys');
            setSettingsOpen(true);
          }}
        />

        <ChatArea
          messages={activeConversation?.messages || []}
          models={allModels}
          currentModel={currentModel}
          settings={settings}
          activeSources={activeSources}
          onQuickPrompt={(prompt) => handleSend(prompt, [])}
          onRegenerateMessage={handleRegenerateMessage}
          onDeleteMessage={handleDeleteMessage}
          onEditUserMessage={handleEditUserMessage}
          onOpenApiKeys={() => {
            setSettingsTab('keys');
            setSettingsOpen(true);
          }}
          onOpenSources={() => setSourcesOpen(true)}
          onEnableProxyAndRetry={handleEnableProxyAndRetry}
          onSwitchToDemoAndRetry={handleSwitchToDemoAndRetry}
        />

        <ChatComposer
          isStreaming={isActiveStreaming}
          onSend={handleSend}
          onStop={handleStopStream}
          sendOnEnter={settings.sendOnEnter}
          currentModel={currentModel}
          thinkingEffort={currentThinkingEffort}
          onCycleThinking={handleCycleThinking}
          activeSourcesCount={activeSources.length}
          activeSourcesTokens={activeSourcesTokens}
          onOpenSources={() => setSourcesOpen((o) => !o)}
          activePluginsCount={activePluginObjects.length}
          onOpenPlugins={() => setPluginsOpen(true)}
          quickDraft={quickDraft}
          onClearQuickDraft={() => setQuickDraft('')}
        />
      </div>

      {/* Right Sources / Knowledge Base Drawer */}
      <SourcesDrawer
        open={sourcesOpen}
        onClose={() => setSourcesOpen(false)}
        sources={relevantSources}
        activeProject={activeProject}
        onAddSource={addSource}
        onToggleSource={toggleSource}
        onUpdateSource={updateSource}
        onDeleteSource={deleteSource}
        onSendQuickSourcePrompt={(prompt) => {
          handleSend(prompt, []);
          if (window.innerWidth < 1280) setSourcesOpen(false);
        }}
      />

      {/* Modals */}
      <PluginsModal
        open={pluginsOpen}
        onClose={() => setPluginsOpen(false)}
        plugins={allPlugins}
        enabledPluginIds={activeConversation?.enabledPlugins || settings.globalPluginIds}
        onTogglePluginForChat={handleTogglePluginForChat}
        onAddCustomPlugin={(plugin) => setCustomPlugins((prev) => [...prev, plugin])}
        onDeleteCustomPlugin={(id) =>
          setCustomPlugins((prev) => prev.filter((p) => p.id !== id))
        }
      />

      <ProjectModal
        open={projectModalOpen}
        editingProject={editingProject}
        onClose={() => {
          setProjectModalOpen(false);
          setEditingProject(null);
        }}
        onSave={(data) => {
          if (editingProject) {
            updateProject(editingProject.id, data);
          } else {
            const created = createProject(data);
            setSelectedProjectFilter(created.id);
            createNewConversation(created.id);
          }
        }}
      />

      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={setSettings}
        allModels={allModels}
        onExportBackup={exportAllData}
        onImportBackup={(json) => {
          importAllData(json);
          showToast('Workspace backup restored');
        }}
        onClearAllChats={() => {
          clearAllChats();
          showToast('All chats cleared');
        }}
        onFactoryReset={() => {
          factoryReset();
          showToast('Workspace reset to defaults');
        }}
      />

      {/* In-app Toast */}
      {toastMessage && (
        <div
          className="pointer-events-none fixed right-4 bottom-24 z-50 rounded-full border px-4 py-1.5 text-xs font-medium shadow-xl"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--accent-ring)',
            color: 'var(--text-primary)',
          }}
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
