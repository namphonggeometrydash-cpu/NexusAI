import React, { useRef, useState } from 'react';
import {
  Bell,
  Check,
  Cpu,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Palette,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Sliders,
  Trash2,
  Upload,
  UserCircle2,
  Volume2,
  X,
} from 'lucide-react';
import { PROVIDER_META } from '../data/models';
import {
  ACCENT_SWATCHES,
  FONT_FAMILY_MAP,
  FONT_SIZE_MAP,
  THEME_PRESETS,
} from '../data/themes';
import { testProviderConnection } from '../services/aiClient';
import {
  AppSettings,
  ColorMode,
  FontFamilyId,
  FontSizeId,
  ModelInfo,
  PlanTier,
  ProviderId,
  ThemePresetId,
  ThinkingEffort,
} from '../types/chat';
import { downloadTextFile } from '../utils/clipboard';
import { playCompletionChime, requestNotificationPermissionSafe } from '../utils/notifications';
import { getStorageMode } from '../utils/safeStorage';

export type SettingsTab = 'keys' | 'models' | 'appearance' | 'notifications' | 'chat';

interface SettingsModalProps {
  open: boolean;
  initialTab?: SettingsTab;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  allModels: ModelInfo[];
  onExportBackup: () => string;
  onImportBackup: (json: string) => void;
  onClearAllChats: () => void;
  onFactoryReset: () => void;
}

const PLAN_TIERS: PlanTier[] = ['BYOK', 'Free', 'Plus', 'Pro', 'Neon', 'Team', 'Enterprise'];
const AVATARS = ['✨', '🚀', '🦉', '⚡', '🎨', '🧠', '🦊', '🌊', '🔮', '📱'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  initialTab = 'keys',
  onClose,
  settings,
  onUpdateSettings,
  allModels,
  onExportBackup,
  onImportBackup,
  onClearAllChats,
  onFactoryReset,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [testingProvider, setTestingProvider] = useState<ProviderId | null>(null);
  const [testResults, setTestResults] = useState<
    Record<string, { ok: boolean; message: string; discovered?: string[] }>
  >({});
  const [newModelProvider, setNewModelProvider] = useState<ProviderId>('openrouter');
  const [newModelId, setNewModelId] = useState('');
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [notifPermission, setNotifPermission] = useState<string>(() => {
    try {
      return typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
    } catch {
      return 'unsupported';
    }
  });
  const importRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) setActiveTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  const updateProvider = (
    pid: ProviderId,
    patch: Partial<AppSettings['providers'][ProviderId]>
  ) => {
    onUpdateSettings((prev) => ({
      ...prev,
      providers: {
        ...prev.providers,
        [pid]: {
          ...prev.providers[pid],
          ...patch,
        },
      },
    }));
  };

  const handleTestProvider = async (pid: ProviderId) => {
    setTestingProvider(pid);
    const cfg = settings.providers[pid];
    const result = await testProviderConnection(
      pid,
      cfg.apiKey,
      cfg.baseUrl,
      settings.connectionMode
    );
    setTestResults((prev) => ({
      ...prev,
      [pid]: {
        ok: result.ok,
        message: result.message,
        discovered: result.discoveredModels,
      },
    }));
    updateProvider(pid, { lastTestedOk: result.ok });
    setTestingProvider(null);
  };

  const handleAddCustomModel = (pid: ProviderId, rawId: string) => {
    const clean = rawId.trim();
    if (!clean) return;
    const existing = settings.providers[pid]?.customModels || [];
    if (existing.includes(clean)) return;
    updateProvider(pid, { customModels: [...existing, clean] });
  };

  const handleRemoveCustomModel = (pid: ProviderId, id: string) => {
    const existing = settings.providers[pid]?.customModels || [];
    updateProvider(pid, { customModels: existing.filter((m) => m !== id) });
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'keys', label: 'API Keys (BYOK)', icon: KeyRound },
    { id: 'models', label: 'Models & Tuning', icon: Cpu },
    { id: 'appearance', label: 'Themes & Font', icon: Palette },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'chat', label: 'Chat & Sign-In', icon: Sliders },
  ];

  const storageStatus = getStorageMode();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-2 sm:p-4 backdrop-blur-xs">
      <div
        className="flex h-[90dvh] max-h-[760px] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl md:flex-row"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Left Navigation */}
        <div
          className="flex shrink-0 flex-col border-b md:w-56 md:border-r md:border-b-0"
          style={{
            backgroundColor: 'var(--bg-sidebar)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between px-4 py-3.5">
            <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              Settings
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 hover:bg-white/10 md:hidden"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className="flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div
            className="mt-auto hidden border-t p-3 text-[11px] md:block"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            <div className="flex items-center gap-1.5 font-semibold" style={{ color: 'var(--text-secondary)' }}>
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>Keys stay in your browser</span>
            </div>
            <p className="mt-1 leading-relaxed">
              No account or sign-in required. Keys are stored locally for iframe use.
            </p>
          </div>
        </div>

        {/* Right Panel */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div
            className="hidden items-center justify-between border-b px-6 py-3.5 md:flex"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              {tabs.find((t) => t.id === activeTab)?.label}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 hover:bg-white/10"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="custom-scrollbar flex-1 overflow-y-auto p-4 sm:p-6">
            {/* TAB 1: API KEYS */}
            {activeTab === 'keys' && (
              <div className="space-y-5">
                {/* Connection Mode Banner */}
                <div
                  className="rounded-2xl border p-4"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                        <Server className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                        <span>Network / iPad Restricted-Firewall Mode</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        Use <strong>Direct Browser</strong> normally, or switch to{' '}
                        <strong>Vercel Same-Origin Proxy (/api/proxy)</strong> if your iPad filter blocks
                        AI API domains or an endpoint restricts CORS.
                      </p>
                    </div>
                    <div
                      className="flex rounded-xl p-1"
                      style={{ backgroundColor: 'var(--bg-elevated)' }}
                    >
                      {(['direct', 'vercel-proxy'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() =>
                            onUpdateSettings((prev) => ({ ...prev, connectionMode: mode }))
                          }
                          className="rounded-lg px-3 py-1.5 text-xs font-semibold transition"
                          style={{
                            backgroundColor:
                              settings.connectionMode === mode ? 'var(--accent)' : 'transparent',
                            color:
                              settings.connectionMode === mode ? '#ffffff' : 'var(--text-secondary)',
                          }}
                        >
                          {mode === 'direct' ? 'Direct Browser' : 'Vercel Proxy'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Provider Cards */}
                <div className="space-y-3">
                  {(
                    [
                      'gemini',
                      'openai',
                      'anthropic',
                      'openrouter',
                      'custom',
                      'xai',
                      'deepseek',
                      'groq',
                    ] as ProviderId[]
                  ).map((pid) => {
                    const meta = PROVIDER_META[pid];
                    const cfg = settings.providers[pid];
                    const isRevealed = Boolean(revealedKeys[pid]);
                    const testRes = testResults[pid];

                    return (
                      <div
                        key={pid}
                        className="rounded-2xl border p-4"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="h-3 w-3 rounded-full"
                              style={{ backgroundColor: meta.badgeColor }}
                            />
                            <div>
                              <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                                {meta.name}
                              </div>
                              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                {meta.tagline}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <select
                              value={cfg.planTier}
                              onChange={(e) =>
                                updateProvider(pid, { planTier: e.target.value as PlanTier })
                              }
                              className="rounded-lg border px-2 py-1 text-[11px] font-medium outline-none"
                              style={{
                                backgroundColor: 'var(--bg-elevated)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-secondary)',
                              }}
                              title="Label your plan tier (e.g. Neon, Pro, Plus)"
                            >
                              {PLAN_TIERS.map((tier) => (
                                <option key={tier} value={tier}>
                                  Plan: {tier}
                                </option>
                              ))}
                            </select>

                            {meta.docsUrl && (
                              <a
                                href={meta.docsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg border px-2 py-1 text-[11px] font-medium hover:underline"
                                style={{
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--accent)',
                                }}
                              >
                                Get Key ↗
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                          <div className="relative sm:col-span-8">
                            <input
                              type={isRevealed ? 'text' : 'password'}
                              value={cfg.apiKey}
                              onChange={(e) => updateProvider(pid, { apiKey: e.target.value })}
                              placeholder={meta.keyPlaceholder || 'Paste API key...'}
                              autoComplete="off"
                              className="w-full rounded-xl border py-2 pl-3 pr-9 font-mono text-[16px] sm:text-xs outline-none"
                              style={{
                                backgroundColor: 'var(--bg-input)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-primary)',
                              }}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedKeys((prev) => ({ ...prev, [pid]: !prev[pid] }))
                              }
                              className="absolute right-2.5 top-1/2 -translate-y-1/2"
                              style={{ color: 'var(--text-muted)' }}
                              aria-label="Toggle API key visibility"
                            >
                              {isRevealed ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>

                          <div className="sm:col-span-4">
                            <button
                              type="button"
                              onClick={() => void handleTestProvider(pid)}
                              disabled={testingProvider === pid}
                              className="flex h-full min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition hover:opacity-90"
                              style={{
                                backgroundColor: 'var(--bg-elevated)',
                                borderColor: 'var(--border-strong)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              <RefreshCw
                                className={`h-3.5 w-3.5 ${testingProvider === pid ? 'animate-spin' : ''}`}
                              />
                              <span>Test & Fetch Models</span>
                            </button>
                          </div>
                        </div>

                        {/* Base URL (important for Custom / Neon / self-hosted proxies) */}
                        <div className="mt-2.5">
                          <input
                            type="url"
                            value={cfg.baseUrl || ''}
                            onChange={(e) => updateProvider(pid, { baseUrl: e.target.value })}
                            placeholder={
                              pid === 'custom'
                                ? 'Base URL (e.g., https://api.your-neon-gateway.com/v1)'
                                : `Base URL override (default: ${meta.defaultBaseUrl})`
                            }
                            className="w-full rounded-xl border px-3 py-1.5 font-mono text-[16px] sm:text-[11px] outline-none"
                            style={{
                              backgroundColor: 'var(--bg-input)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-secondary)',
                            }}
                          />
                        </div>

                        {/* Test Status & One-Click Model Importer */}
                        {testRes && (
                          <div
                            className={`mt-2.5 rounded-xl p-2.5 text-xs ${
                              testRes.ok
                                ? 'bg-emerald-500/12 text-emerald-300'
                                : 'bg-red-500/12 text-red-300'
                            }`}
                          >
                            <div className="font-medium">{testRes.message}</div>
                            {testRes.discovered && testRes.discovered.length > 0 && (
                              <div className="mt-2">
                                <div className="mb-1 text-[10px] uppercase tracking-wider opacity-80">
                                  Tap a discovered model to import into selector:
                                </div>
                                <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto custom-scrollbar">
                                  {testRes.discovered.map((mid) => {
                                    const already = allModels.some(
                                      (m) => m.id === mid && m.provider === pid
                                    );
                                    return (
                                      <button
                                        key={mid}
                                        type="button"
                                        onClick={() => handleAddCustomModel(pid, mid)}
                                        disabled={already}
                                        className="rounded-md border border-white/15 bg-black/25 px-2 py-0.5 text-[10px] font-mono disabled:opacity-50"
                                      >
                                        {already ? `✓ ${mid}` : `+ ${mid}`}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: MODELS & TUNING */}
            {activeTab === 'models' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Default Model for New Chats
                    </label>
                    <select
                      value={settings.defaultModelId}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({ ...prev, defaultModelId: e.target.value }))
                      }
                      className="w-full rounded-xl border px-3 py-2.5 text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {allModels.map((m) => (
                        <option key={`${m.provider}:${m.id}`} value={m.id}>
                          [{PROVIDER_META[m.provider].shortName}] {m.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Default Thinking Effort
                    </label>
                    <select
                      value={settings.defaultThinkingEffort}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          defaultThinkingEffort: e.target.value as ThinkingEffort,
                        }))
                      }
                      className="w-full rounded-xl border px-3 py-2.5 text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {(['off', 'low', 'medium', 'high', 'max'] as ThinkingEffort[]).map((ef) => (
                        <option key={ef} value={ef}>
                          {ef.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Temperature & Max Tokens */}
                <div
                  className="grid grid-cols-1 gap-4 rounded-2xl border p-4 sm:grid-cols-2"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div>
                    <div className="mb-1 flex justify-between text-xs font-semibold">
                      <span style={{ color: 'var(--text-secondary)' }}>Temperature</span>
                      <span style={{ color: 'var(--accent)' }}>{settings.temperature.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={settings.temperature}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          temperature: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full accent-[var(--accent)]"
                    />
                    <div className="mt-1 flex justify-between text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      <span>0.0 Precise</span>
                      <span>0.7 Balanced</span>
                      <span>1.5 Creative</span>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-xs font-semibold">
                      <span style={{ color: 'var(--text-secondary)' }}>Max Output Tokens</span>
                      <span style={{ color: 'var(--accent)' }}>{settings.maxTokens}</span>
                    </div>
                    <input
                      type="range"
                      min={512}
                      max={32768}
                      step={512}
                      value={settings.maxTokens}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          maxTokens: parseInt(e.target.value, 10),
                        }))
                      }
                      className="w-full accent-[var(--accent)]"
                    />
                  </div>
                </div>

                {/* Import Custom Model Manually */}
                <div
                  className="rounded-2xl border p-4"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                    Import / Add Custom Model ID
                  </div>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Add any exact model slug from OpenAI, Anthropic, Gemini, OpenRouter, or your Custom/Neon gateway.
                  </p>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <select
                      value={newModelProvider}
                      onChange={(e) => setNewModelProvider(e.target.value as ProviderId)}
                      className="rounded-xl border px-3 py-2 text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {(Object.keys(PROVIDER_META) as ProviderId[])
                        .filter((p) => p !== 'demo')
                        .map((p) => (
                          <option key={p} value={p}>
                            {PROVIDER_META[p].shortName}
                          </option>
                        ))}
                    </select>
                    <input
                      type="text"
                      value={newModelId}
                      onChange={(e) => setNewModelId(e.target.value)}
                      placeholder="e.g., anthropic/claude-opus-4 or gpt-5-mini"
                      className="flex-1 rounded-xl border px-3 py-2 font-mono text-[16px] sm:text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        handleAddCustomModel(newModelProvider, newModelId);
                        setNewModelId('');
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Import Model</span>
                    </button>
                  </div>

                  {/* List user custom models */}
                  {(Object.keys(settings.providers) as ProviderId[]).some(
                    (pid) => (settings.providers[pid]?.customModels || []).length > 0
                  ) && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(Object.keys(settings.providers) as ProviderId[]).flatMap((pid) =>
                        (settings.providers[pid]?.customModels || []).map((mid) => (
                          <span
                            key={`${pid}:${mid}`}
                            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px]"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <span style={{ color: PROVIDER_META[pid].badgeColor }}>●</span>
                            <span className="font-mono">{mid}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveCustomModel(pid, mid)}
                              className="hover:text-red-400"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Global System Prompt */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Global Custom Instructions (System Prompt)
                  </label>
                  <textarea
                    value={settings.globalSystemPrompt}
                    onChange={(e) =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        globalSystemPrompt: e.target.value,
                      }))
                    }
                    rows={4}
                    placeholder="Instructions applied across all conversations (unless overridden by Project or Plugins)..."
                    className="w-full resize-none rounded-xl border p-3 text-[16px] sm:text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>
            )}

            {/* TAB 3: APPEARANCE & THEMES */}
            {activeTab === 'appearance' && (
              <div className="space-y-6">
                {/* Color Mode */}
                <div>
                  <label className="mb-2 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Color Mode
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['dark', 'light', 'system'] as ColorMode[]).map((cm) => (
                      <button
                        key={cm}
                        type="button"
                        onClick={() => onUpdateSettings((prev) => ({ ...prev, colorMode: cm }))}
                        className="rounded-xl border py-2.5 text-xs font-semibold capitalize transition"
                        style={{
                          backgroundColor:
                            settings.colorMode === cm ? 'var(--accent-soft)' : 'var(--bg-surface)',
                          borderColor:
                            settings.colorMode === cm ? 'var(--accent)' : 'var(--border-subtle)',
                          color:
                            settings.colorMode === cm ? 'var(--accent)' : 'var(--text-primary)',
                        }}
                      >
                        {cm}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Theme Presets */}
                <div>
                  <label className="mb-2 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    AI App Interface Theme
                  </label>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {(Object.keys(THEME_PRESETS) as ThemePresetId[]).map((tid) => {
                      const theme = THEME_PRESETS[tid];
                      const active = settings.themePreset === tid;
                      return (
                        <button
                          key={tid}
                          type="button"
                          onClick={() =>
                            onUpdateSettings((prev) => ({
                              ...prev,
                              themePreset: tid,
                              accentColor: theme.defaultAccent,
                            }))
                          }
                          className="flex items-center gap-3 rounded-2xl border p-3 text-left transition"
                          style={{
                            backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                            borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                          }}
                        >
                          <div
                            className="h-10 w-10 shrink-0 rounded-xl border border-white/15"
                            style={{ background: theme.previewGradient }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                                {theme.name}
                              </span>
                              {active && <Check className="h-4 w-4" style={{ color: 'var(--accent)' }} />}
                            </div>
                            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              {theme.tagline}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Accent Color */}
                <div>
                  <label className="mb-2 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Accent Color
                  </label>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {ACCENT_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() =>
                          onUpdateSettings((prev) => ({ ...prev, accentColor: sw.hex }))
                        }
                        className="flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor:
                            settings.accentColor.toLowerCase() === sw.hex
                              ? sw.hex
                              : 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: sw.hex }}
                        />
                        <span>{sw.name}</span>
                      </button>
                    ))}
                    <label
                      className="flex h-9 cursor-pointer items-center gap-2 rounded-xl border px-3 text-xs"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <span>Custom</span>
                      <input
                        type="color"
                        value={settings.accentColor}
                        onChange={(e) =>
                          onUpdateSettings((prev) => ({ ...prev, accentColor: e.target.value }))
                        }
                        className="h-5 w-5 cursor-pointer bg-transparent"
                      />
                    </label>
                  </div>
                </div>

                {/* Font Family & Size & Density */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Text Font
                    </label>
                    <select
                      value={settings.fontFamily}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          fontFamily: e.target.value as FontFamilyId,
                        }))
                      }
                      className="w-full rounded-xl border px-3 py-2.5 text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {(Object.keys(FONT_FAMILY_MAP) as FontFamilyId[]).map((fid) => (
                        <option key={fid} value={fid}>
                          {FONT_FAMILY_MAP[fid].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Text Size
                    </label>
                    <select
                      value={settings.fontSize}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          fontSize: e.target.value as FontSizeId,
                        }))
                      }
                      className="w-full rounded-xl border px-3 py-2.5 text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {(Object.keys(FONT_SIZE_MAP) as FontSizeId[]).map((sid) => (
                        <option key={sid} value={sid}>
                          {FONT_SIZE_MAP[sid].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Message Spacing
                    </label>
                    <select
                      value={settings.density}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          density: e.target.value as 'compact' | 'comfortable',
                        }))
                      }
                      className="w-full rounded-xl border px-3 py-2.5 text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <option value="comfortable">Comfortable</option>
                      <option value="compact">Compact</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: NOTIFICATIONS */}
            {activeTab === 'notifications' && (
              <div className="space-y-4">
                <div
                  className="flex items-center justify-between gap-4 rounded-2xl border p-4"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div>
                    <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                      Response Completion Chime
                    </div>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                      Plays a soft audio bell when a long AI response finishes generating.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={playCompletionChime}
                      className="flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Test</span>
                    </button>
                    <input
                      type="checkbox"
                      checked={settings.notifications.soundChime}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          notifications: { ...prev.notifications, soundChime: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                  </div>
                </div>

                <div
                  className="flex items-center justify-between gap-4 rounded-2xl border p-4"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div>
                    <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                      System Browser Notifications
                    </div>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                      Status: <strong className="capitalize">{notifPermission}</strong>. Note: some
                      embedded Google Sites iframes disable OS notifications on iPadOS.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const status = await requestNotificationPermissionSafe();
                        setNotifPermission(status);
                        if (status === 'granted') {
                          onUpdateSettings((prev) => ({
                            ...prev,
                            notifications: { ...prev.notifications, browserNotify: true },
                          }));
                        }
                      }}
                      className="rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--accent)',
                      }}
                    >
                      Request Permission
                    </button>
                    <input
                      type="checkbox"
                      checked={settings.notifications.browserNotify}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          notifications: {
                            ...prev.notifications,
                            browserNotify: e.target.checked,
                          },
                        }))
                      }
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                  </div>
                </div>

                <div
                  className="flex items-center justify-between gap-4 rounded-2xl border p-4"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div>
                    <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                      In-App Toast Alerts
                    </div>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                      Subtle non-intrusive toast notifications inside the embed when tasks complete.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.notifications.visualFlash}
                    onChange={(e) =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        notifications: { ...prev.notifications, visualFlash: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                </div>
              </div>
            )}

            {/* TAB 5: CHAT SETTINGS, SIGN-IN & BACKUP */}
            {activeTab === 'chat' && (
              <div className="space-y-5">
                {/* Optional Sign-in / Local Profile */}
                <div
                  className="rounded-2xl border p-4 space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                      <UserCircle2 className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                      <span>Profile & Optional Sign-In</span>
                    </div>
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                      Sign-In Not Required
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        Display Name
                      </label>
                      <input
                        type="text"
                        value={settings.profile.displayName}
                        onChange={(e) =>
                          onUpdateSettings((prev) => ({
                            ...prev,
                            profile: { ...prev.profile, displayName: e.target.value },
                          }))
                        }
                        className="w-full rounded-xl border px-3 py-2 text-[16px] sm:text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        Profile Mode
                      </label>
                      <select
                        value={settings.profile.signInMode}
                        onChange={(e) =>
                          onUpdateSettings((prev) => ({
                            ...prev,
                            profile: {
                              ...prev.profile,
                              signInMode: e.target.value as 'none' | 'local' | 'vault',
                            },
                          }))
                        }
                        className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <option value="none">Anonymous Guest (No Sign-In)</option>
                        <option value="local">Local Browser Profile</option>
                        <option value="vault">BYOK Encrypted Backup Profile</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {AVATARS.map((av) => (
                      <button
                        key={av}
                        type="button"
                        onClick={() =>
                          onUpdateSettings((prev) => ({
                            ...prev,
                            profile: { ...prev.profile, avatarEmoji: av },
                          }))
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg border text-sm"
                        style={{
                          backgroundColor:
                            settings.profile.avatarEmoji === av
                              ? 'var(--accent-soft)'
                              : 'var(--bg-elevated)',
                          borderColor:
                            settings.profile.avatarEmoji === av
                              ? 'var(--accent)'
                              : 'var(--border-subtle)',
                        }}
                      >
                        {av}
                      </button>
                    ))}
                  </div>

                  {/* Optional iPad Passcode Lock */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center gap-2">
                      <Lock className="h-3.5 w-3.5" style={{ color: 'var(--text-secondary)' }} />
                      <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                        Optional iPad Passcode Lock
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        maxLength={8}
                        value={settings.profile.passcodePin}
                        onChange={(e) =>
                          onUpdateSettings((prev) => ({
                            ...prev,
                            profile: { ...prev.profile, passcodePin: e.target.value },
                          }))
                        }
                        placeholder="4-8 digit PIN"
                        className="w-28 rounded-lg border px-2.5 py-1 text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <input
                        type="checkbox"
                        checked={settings.profile.passcodeEnabled}
                        disabled={!settings.profile.passcodePin.trim()}
                        onChange={(e) =>
                          onUpdateSettings((prev) => ({
                            ...prev,
                            profile: { ...prev.profile, passcodeEnabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-[var(--accent)]"
                      />
                    </div>
                  </div>
                </div>

                {/* Chat Behavior Toggles */}
                <div
                  className="divide-y rounded-2xl border"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {(
                    [
                      {
                        key: 'streamResponses',
                        label: 'Stream responses live',
                        desc: 'Show tokens word-by-word as the model generates.',
                      },
                      {
                        key: 'sendOnEnter',
                        label: 'Press Enter to send',
                        desc: 'Turn off on iPad keyboards if you prefer Cmd/Ctrl + Enter to send.',
                      },
                      {
                        key: 'autoGenerateTitles',
                        label: 'Auto-name new conversations',
                        desc: 'Automatically title chats from your first message.',
                      },
                      {
                        key: 'autoScroll',
                        label: 'Auto-scroll while streaming',
                        desc: 'Follow latest tokens automatically unless you scroll up.',
                      },
                      {
                        key: 'showThinkingByDefault',
                        label: 'Expand Thought Process by default',
                        desc: 'Keep reasoning traces open automatically.',
                      },
                      {
                        key: 'showTokenStats',
                        label: 'Show token & timing stats',
                        desc: 'Display estimated token counts and response duration.',
                      },
                      {
                        key: 'showTimestamps',
                        label: 'Show message timestamps',
                        desc: 'Display time beside messages.',
                      },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div>
                        <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {item.label}
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {item.desc}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(settings[item.key])}
                        onChange={(e) =>
                          onUpdateSettings((prev) => ({
                            ...prev,
                            [item.key]: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                      />
                    </label>
                  ))}
                </div>

                {/* Data, Storage Diagnostics & Backup */}
                <div
                  className="space-y-3 rounded-2xl border p-4"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                      Storage & Backup
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        storageStatus === 'localStorage'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {storageStatus === 'localStorage'
                        ? 'localStorage Active (Persistent)'
                        : 'Iframe Sandbox Mode (Session Memory — Export JSON to save!)'}
                    </span>
                  </div>

                  <input
                    ref={importRef}
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const text = await f.text();
                        onImportBackup(text);
                        setBackupMessage('Backup restored successfully!');
                      } catch {
                        setBackupMessage('Invalid backup JSON file.');
                      }
                      e.target.value = '';
                    }}
                  />

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const data = onExportBackup();
                        downloadTextFile(
                          `nexus-ai-backup-${new Date().toISOString().slice(0, 10)}.json`,
                          data,
                          'application/json'
                        );
                        setBackupMessage('Backup JSON exported.');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export JSON Backup</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => importRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Import Backup</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Delete all conversations? Your API keys & projects stay intact.')) {
                          onClearAllChats();
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Clear Chats</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            'Factory reset removes all chats, projects, sources, settings, and API keys from this browser. Continue?'
                          )
                        ) {
                          onFactoryReset();
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/20 px-3 py-2 text-xs font-semibold text-red-200"
                    >
                      <span>Factory Reset</span>
                    </button>
                  </div>

                  {backupMessage && (
                    <div className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                      {backupMessage}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
