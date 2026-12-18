import React, { useEffect, useState } from 'react';
import { FolderKanban, X } from 'lucide-react';
import { Project } from '../types/chat';

interface ProjectModalProps {
  open: boolean;
  editingProject: Project | null;
  onClose: () => void;
  onSave: (data: {
    name: string;
    description: string;
    color: string;
    icon: string;
    systemPrompt: string;
  }) => void;
}

const ICONS = ['📁', '🚀', '📚', '💻', '🧪', '🎨', '📝', '⚡', '🧠', '🌍'];
const COLORS = ['#4f86f7', '#10a37f', '#d97757', '#06b6d4', '#8b5cf6', '#f43f5e', '#f59e0b'];

export const ProjectModal: React.FC<ProjectModalProps> = ({
  open,
  editingProject,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('📁');
  const [color, setColor] = useState('#4f86f7');
  const [systemPrompt, setSystemPrompt] = useState('');

  useEffect(() => {
    if (editingProject) {
      setName(editingProject.name);
      setDescription(editingProject.description);
      setIcon(editingProject.icon || '📁');
      setColor(editingProject.color || '#4f86f7');
      setSystemPrompt(editingProject.systemPrompt || '');
    } else {
      setName('');
      setDescription('');
      setIcon('📁');
      setColor('#4f86f7');
      setSystemPrompt('');
    }
  }, [editingProject, open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      description: description.trim(),
      icon,
      color,
      systemPrompt: systemPrompt.trim(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2">
            <FolderKanban className="h-5 w-5" style={{ color }} />
            <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              {editingProject ? 'Edit Project' : 'Create Project'}
            </h2>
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

        <div className="space-y-4 p-5">
          <div>
            <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Project Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., AP Chemistry, App Build, Research..."
              className="w-full rounded-xl border px-3 py-2 text-[16px] sm:text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Icon
              </label>
              <div className="flex flex-wrap gap-1">
                {ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setIcon(ic)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border text-sm"
                    style={{
                      backgroundColor: icon === ic ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      borderColor: icon === ic ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Tag Color
              </label>
              <div className="flex flex-wrap gap-1.5">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className="h-7 w-7 rounded-full border-2 transition"
                    style={{
                      backgroundColor: c,
                      borderColor: color === c ? '#ffffff' : 'transparent',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Description (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What belongs in this workspace?"
              className="w-full rounded-xl border px-3 py-2 text-[16px] sm:text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Project Instructions (Applied to every chat in this project)
            </label>
            <textarea
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              rows={3}
              placeholder="e.g., Always reply concisely and use metric units..."
              className="w-full resize-none rounded-xl border p-2.5 text-[16px] sm:text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
        </div>

        <div
          className="flex justify-end gap-2 border-t px-5 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {editingProject ? 'Save Project' : 'Create Project'}
          </button>
        </div>
      </form>
    </div>
  );
};
