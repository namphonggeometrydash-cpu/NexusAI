import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Brain,
  Check,
  ChevronDown,
  FolderKanban,
  Menu,
  PanelLeft,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { PROVIDER_META } from '../data/models';
import { AppSettings, ModelInfo, Project, ProviderId, ThinkingEffort } from '../types/chat';

interface HeaderBarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  models: ModelInfo[];
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
  thinkingEffort: ThinkingEffort;
  onChangeThinkingEffort: (effort: ThinkingEffort) => void;
  settings: AppSettings;
  activeProject: Project | null;
  sourcesOpen: boolean;
  onToggleSources: () => void;
  activeSourcesCount: number;
  onNewChat: () => void;
  onOpenApiSettings: () => void;
}

const EFFORT_OPTIONS: Array<{ id: ThinkingEffort; label: string; desc: string }> = [
  { id: 'off', label: 'Off', desc: 'Fastest direct output' },
  { id: 'low', label: 'Low', desc: 'Light reasoning pass' },
  { id: 'medium', label: 'Medium', desc: 'Balanced depth & speed' },
  { id: 'high', label: 'High', desc: 'Deep step-by-step analysis' },
  { id: 'max', label: 'Max', desc: 'Maximum thinking budget' },
];

export const HeaderBar: React.FC<HeaderBarProps> = ({
  sidebarOpen,
  onToggleSidebar,
  models,
  selectedModelId,
  onSelectModel,
  thinkingEffort,
  onChangeThinkingEffort,
  settings,
  activeProject,
  sourcesOpen,
  onToggleSources,
  activeSourcesCount,
  onNewChat,
  onOpenApiSettings,
}) => {
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [effortMenuOpen, setEffortMenuOpen] = useState(false);
  const [modelQuery, setModelQuery] = useState('');
  const modelRef = useRef<HTMLDivElement>(null);
  const effortRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (modelRef.current && !modelRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
      if (effortRef.current && !effortRef.current.contains(e.target as Node)) {
        setEffortMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const currentModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) || models[0],
    [models, selectedModelId]
  );

  const groupedModels = useMemo(() => {
    const q = modelQuery.trim().toLowerCase();
    const filtered = models.filter(
      (m) =>
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        PROVIDER_META[m.provider].name.toLowerCase().includes(q)
    );

    const groups = new Map<ProviderId, ModelInfo[]>();
    for (const m of filtered) {
      const list = groups.get(m.provider) || [];
      list.push(m);
      groups.set(m.provider, list);
    }
    return Array.from(groups.entries());
  }, [models, modelQuery]);

  const hasKey = (provider: ProviderId): boolean => {
    if (provider === 'demo') return true;
    const cfg = settings.providers[provider];
    if (provider === 'custom') return Boolean(cfg?.baseUrl?.trim());
    return Boolean(cfg?.apiKey?.trim());
  };

  return (
    <header
      className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3 sm:px-4"
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-app)',
      }}
    >
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition hover:bg-white/10"
          style={{ color: 'var(--text-secondary)' }}
          aria-label="Toggle sidebar"
          title={sidebarOpen ? 'Collapse sidebar' : 'Open sidebar'}
        >
          <Menu className="h-5 w-5 lg:hidden" />
          <PanelLeft className="hidden h-5 w-5 lg:block" />
        </button>

        {/* Model Selector Dropdown */}
        <div className="relative" ref={modelRef}>
          <button
            type="button"
            onClick={() => {
              setModelMenuOpen((o) => !o);
              setEffortMenuOpen(false);
            }}
            className="flex h-10 max-w-[180px] items-center gap-2 rounded-xl border px-2.5 text-sm font-medium transition sm:max-w-[270px] sm:px-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{
                backgroundColor: currentModel
                  ? PROVIDER_META[currentModel.provider].badgeColor
                  : 'var(--accent)',
              }}
            />
            <span className="truncate">{currentModel?.name || 'Select Model'}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-65" />
          </button>

          {modelMenuOpen && (
            <div
              className="fixed left-3 right-3 top-16 z-50 flex max-h-[70dvh] flex-col overflow-hidden rounded-2xl border shadow-2xl sm:absolute sm:left-0 sm:right-auto sm:top-12 sm:w-[360px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div
                className="flex items-center gap-2 border-b px-3 py-2.5"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={modelQuery}
                  onChange={(e) => setModelQuery(e.target.value)}
                  placeholder="Search Gemini, GPT, Claude, OpenRouter..."
                  className="w-full bg-transparent text-[16px] sm:text-xs outline-none"
                  style={{ color: 'var(--text-primary)' }}
                />
              </div>

              <div className="custom-scrollbar flex-1 overflow-y-auto p-1.5">
                {groupedModels.map(([provider, list]) => {
                  const meta = PROVIDER_META[provider];
                  const ready = hasKey(provider);
                  return (
                    <div key={provider} className="mb-2 last:mb-0">
                      <div className="flex items-center justify-between px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider">
                        <span className="flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: meta.badgeColor }}
                          />
                          {meta.name}
                        </span>
                        {ready ? (
                          <span className="text-[10px] font-medium text-emerald-400">
                            {provider === 'demo' ? 'Built-in' : settings.providers[provider]?.planTier || 'Ready'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setModelMenuOpen(false);
                              onOpenApiSettings();
                            }}
                            className="text-[10px] font-medium underline"
                            style={{ color: 'var(--accent)' }}
                          >
                            + Add Key
                          </button>
                        )}
                      </div>

                      {list.map((m) => {
                        const selected = m.id === selectedModelId;
                        return (
                          <button
                            key={`${m.provider}:${m.id}`}
                            type="button"
                            onClick={() => {
                              onSelectModel(m.id);
                              setModelMenuOpen(false);
                            }}
                            className="flex w-full items-start justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition"
                            style={{
                              backgroundColor: selected ? 'var(--accent-soft)' : 'transparent',
                            }}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="truncate text-xs font-semibold"
                                  style={{ color: 'var(--text-primary)' }}
                                >
                                  {m.name}
                                </span>
                                {m.badge && (
                                  <span
                                    className="rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase"
                                    style={{
                                      backgroundColor: 'var(--bg-surface)',
                                      color: 'var(--text-secondary)',
                                    }}
                                  >
                                    {m.badge}
                                  </span>
                                )}
                              </div>
                              <p
                                className="mt-0.5 line-clamp-1 text-[11px]"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {m.description}
                              </p>
                            </div>
                            {selected && (
                              <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
                {groupedModels.length === 0 && (
                  <div className="p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                    No models match "{modelQuery}". You can import custom models in Settings → Models.
                  </div>
                )}
              </div>

              <div
                className="flex items-center justify-between border-t px-3 py-2 text-[11px]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <span style={{ color: 'var(--text-muted)' }}>BYOK Multi-Model Hub</span>
                <button
                  type="button"
                  onClick={() => {
                    setModelMenuOpen(false);
                    onOpenApiSettings();
                  }}
                  className="font-semibold hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  Configure Keys & Import →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Thinking Effort Pill */}
        <div className="relative" ref={effortRef}>
          <button
            type="button"
            onClick={() => {
              setEffortMenuOpen((o) => !o);
              setModelMenuOpen(false);
            }}
            className="flex h-10 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition"
            style={{
              backgroundColor: thinkingEffort !== 'off' ? 'var(--accent-soft)' : 'var(--bg-surface)',
              borderColor: thinkingEffort !== 'off' ? 'var(--accent-ring)' : 'var(--border-subtle)',
              color: thinkingEffort !== 'off' ? 'var(--accent)' : 'var(--text-secondary)',
            }}
            title="Adjust thinking effort"
          >
            <Brain className="h-3.5 w-3.5" />
            <span className="hidden capitalize sm:inline">{thinkingEffort}</span>
            <ChevronDown className="h-3 w-3 opacity-70" />
          </button>

          {effortMenuOpen && (
            <div
              className="absolute left-0 top-12 z-50 w-56 overflow-hidden rounded-2xl border p-1.5 shadow-2xl"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div
                className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                Thinking Effort
              </div>
              {EFFORT_OPTIONS.map((opt) => {
                const active = opt.id === thinkingEffort;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChangeThinkingEffort(opt.id);
                      setEffortMenuOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    <div>
                      <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {opt.label}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {opt.desc}
                      </div>
                    </div>
                    {active && <Check className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Project Badge */}
        {activeProject && (
          <div
            className="hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium md:flex"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <FolderKanban className="h-3.5 w-3.5" style={{ color: activeProject.color }} />
            <span className="max-w-[120px] truncate">{activeProject.name}</span>
          </div>
        )}
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onNewChat}
          className="flex h-10 w-10 items-center justify-center rounded-xl border transition sm:hidden"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
          title="New Chat"
          aria-label="New Chat"
        >
          <Plus className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleSources}
          className="flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition"
          style={{
            backgroundColor: sourcesOpen || activeSourcesCount > 0 ? 'var(--accent-soft)' : 'var(--bg-surface)',
            borderColor: sourcesOpen || activeSourcesCount > 0 ? 'var(--accent-ring)' : 'var(--border-subtle)',
            color: sourcesOpen || activeSourcesCount > 0 ? 'var(--accent)' : 'var(--text-primary)',
          }}
          title="Open Sources / Knowledge Base drawer"
        >
          <BookOpen className="h-4 w-4" />
          <span className="hidden sm:inline">Sources</span>
          {activeSourcesCount > 0 && (
            <span
              className="flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {activeSourcesCount}
            </span>
          )}
        </button>

        <div
          className="hidden items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium xl:flex"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
          title={
            settings.connectionMode === 'vercel-proxy'
              ? 'Routing through same-origin /api/proxy'
              : 'Direct browser BYOK requests'
          }
        >
          <Sparkles className="h-3 w-3" style={{ color: 'var(--accent)' }} />
          <span>{settings.connectionMode === 'vercel-proxy' ? 'Proxy' : 'Direct'}</span>
        </div>
      </div>
    </header>
  );
};
