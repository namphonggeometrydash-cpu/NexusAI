import React, { useState } from 'react';
import {
  BookOpenCheck,
  Calculator,
  Check,
  Code2,
  Globe,
  GraduationCap,
  Network,
  Plug,
  Plus,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { PluginConfig } from '../types/chat';
import { createId } from '../utils/tokens';

interface PluginsModalProps {
  open: boolean;
  onClose: () => void;
  plugins: PluginConfig[];
  enabledPluginIds: string[];
  onTogglePluginForChat: (pluginId: string) => void;
  onAddCustomPlugin: (plugin: PluginConfig) => void;
  onDeleteCustomPlugin: (pluginId: string) => void;
}

function renderPluginIcon(iconName: string) {
  switch (iconName) {
    case 'BookOpenCheck':
      return <BookOpenCheck className="h-4 w-4" />;
    case 'Code2':
      return <Code2 className="h-4 w-4" />;
    case 'GraduationCap':
      return <GraduationCap className="h-4 w-4" />;
    case 'Network':
      return <Network className="h-4 w-4" />;
    case 'Zap':
      return <Zap className="h-4 w-4" />;
    case 'Globe':
      return <Globe className="h-4 w-4" />;
    case 'Calculator':
      return <Calculator className="h-4 w-4" />;
    default:
      return <Plug className="h-4 w-4" />;
  }
}

export const PluginsModal: React.FC<PluginsModalProps> = ({
  open,
  onClose,
  plugins,
  enabledPluginIds,
  onTogglePluginForChat,
  onAddCustomPlugin,
  onDeleteCustomPlugin,
}) => {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [instruction, setInstruction] = useState('');

  if (!open) return null;

  const handleCreate = () => {
    if (!name.trim() || !instruction.trim()) return;
    onAddCustomPlugin({
      id: createId('plug'),
      name: name.trim(),
      description: description.trim() || 'Custom user plugin instruction',
      icon: 'Plug',
      category: 'Custom',
      systemInstruction: instruction.trim(),
      isCustom: true,
    });
    setName('');
    setDescription('');
    setInstruction('');
    setCreating(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div
        className="flex max-h-[85dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5">
            <Plug className="h-5 w-5" style={{ color: 'var(--accent)' }} />
            <div>
              <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Plugins & Capabilities
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Toggle tools and behavior modules for this conversation
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 hover:bg-white/10"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="custom-scrollbar flex-1 space-y-2.5 overflow-y-auto p-4">
          {plugins.map((plugin) => {
            const active = enabledPluginIds.includes(plugin.id);
            return (
              <div
                key={plugin.id}
                className="flex items-start justify-between gap-3 rounded-xl border p-3 transition"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent-ring)' : 'var(--border-subtle)',
                }}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      color: active ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {renderPluginIcon(plugin.icon)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                        {plugin.name}
                      </span>
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {plugin.category}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {plugin.description}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {plugin.isCustom && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomPlugin(plugin.id)}
                      className="rounded-lg p-1.5 text-red-400 hover:bg-red-500/15"
                      title="Delete custom plugin"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onTogglePluginForChat(plugin.id)}
                    className="flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-semibold transition"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-elevated)',
                      color: active ? '#ffffff' : 'var(--text-primary)',
                    }}
                  >
                    {active && <Check className="h-3.5 w-3.5" />}
                    <span>{active ? 'Enabled' : 'Enable'}</span>
                  </button>
                </div>
              </div>
            );
          })}

          {creating ? (
            <div
              className="space-y-2.5 rounded-xl border p-3.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--accent-ring)',
              }}
            >
              <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                Create Custom Plugin
              </div>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Plugin name (e.g., AP History Essay Grader)"
                className="w-full rounded-lg border px-3 py-2 text-[16px] sm:text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short description"
                className="w-full rounded-lg border px-3 py-2 text-[16px] sm:text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <textarea
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                rows={3}
                placeholder="System instruction injected when plugin is enabled..."
                className="w-full resize-none rounded-lg border p-2.5 text-[16px] sm:text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="rounded-lg px-3 py-1.5 text-xs"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreate}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Save Plugin
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed text-xs font-semibold transition hover:opacity-90"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--accent)',
              }}
            >
              <Plus className="h-4 w-4" />
              <span>Add Custom Plugin</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
