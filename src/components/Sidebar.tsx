import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Edit2,
  FolderKanban,
  FolderPlus,
  MessageSquare,
  MoreHorizontal,
  Pin,
  PinOff,
  Plug,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { THEME_PRESETS } from '../data/themes';
import { AppSettings, Conversation, Project, ProviderId } from '../types/chat';
import { downloadTextFile } from '../utils/clipboard';
import { formatRelativeDate } from '../utils/tokens';

interface SidebarProps {
  open: boolean;
  onCloseMobile: () => void;
  conversations: Conversation[];
  activeConversationId: string;
  onSelectConversation: (id: string) => void;
  onNewConversation: (projectId?: string | null) => void;
  onDeleteConversation: (id: string) => void;
  onUpdateConversation: (id: string, updater: (c: Conversation) => Conversation) => void;
  projects: Project[];
  selectedProjectFilter: string | null;
  onSelectProjectFilter: (projectId: string | null) => void;
  onOpenNewProject: () => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (id: string) => void;
  activePluginCount: number;
  onOpenPlugins: () => void;
  onOpenSettings: (tab?: string) => void;
  settings: AppSettings;
}

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  onCloseMobile,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onUpdateConversation,
  projects,
  selectedProjectFilter,
  onSelectProjectFilter,
  onOpenNewProject,
  onEditProject,
  onDeleteProject,
  activePluginCount,
  onOpenPlugins,
  onOpenSettings,
  settings,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [projectsExpanded, setProjectsExpanded] = useState(true);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  const configuredKeysCount = useMemo(() => {
    return (Object.keys(settings.providers) as ProviderId[]).filter((pid) => {
      if (pid === 'demo') return false;
      if (pid === 'custom') return Boolean(settings.providers[pid]?.baseUrl?.trim());
      return Boolean(settings.providers[pid]?.apiKey?.trim());
    }).length;
  }, [settings.providers]);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...conversations]
      .filter((c) => (selectedProjectFilter ? c.projectId === selectedProjectFilter : true))
      .filter((c) => {
        if (!q) return true;
        if (c.title.toLowerCase().includes(q)) return true;
        return c.messages.some((m) => m.content.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [conversations, selectedProjectFilter, searchQuery]);

  const groupedConversations = useMemo(() => {
    const pinned: Conversation[] = [];
    const groups = new Map<string, Conversation[]>();

    for (const c of filteredConversations) {
      if (c.pinned) {
        pinned.push(c);
        continue;
      }
      const label = formatRelativeDate(c.updatedAt);
      const list = groups.get(label) || [];
      list.push(c);
      groups.set(label, list);
    }

    const result: Array<{ label: string; items: Conversation[] }> = [];
    if (pinned.length > 0) result.push({ label: 'Pinned', items: pinned });
    groups.forEach((items, label) => result.push({ label, items }));
    return result;
  }, [filteredConversations]);

  const projectCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of conversations) {
      if (c.projectId) map.set(c.projectId, (map.get(c.projectId) || 0) + 1);
    }
    return map;
  }, [conversations]);

  const handleExportChatMarkdown = (conv: Conversation) => {
    const lines = [
      `# ${conv.title}`,
      `Model: ${conv.modelId} | Exported: ${new Date().toLocaleString()}`,
      '',
      ...conv.messages.map((m) => {
        const who = m.role === 'user' ? 'User' : `Assistant (${m.modelId || ''})`;
        return `## ${who}\n\n${m.content}\n`;
      }),
    ];
    const safeName = conv.title.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 48) || 'chat';
    downloadTextFile(`${safeName}.md`, lines.join('\n'), 'text/markdown;charset=utf-8');
    setMenuOpenId(null);
  };

  const commitRename = (id: string) => {
    const trimmed = renameText.trim();
    if (trimmed) {
      onUpdateConversation(id, (c) => ({ ...c, title: trimmed }));
    }
    setRenamingId(null);
  };

  const sidebarContent = (
    <aside
      className="flex h-full w-72 shrink-0 flex-col border-r select-none"
      style={{
        backgroundColor: 'var(--bg-sidebar)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Top Brand + New Chat */}
      <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-sm"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            N
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              NexusAI
            </div>
            <div className="truncate text-[10px]" style={{ color: 'var(--text-muted)' }}>
              No Sign-In · BYOK Hub
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          className="flex h-8 w-8 items-center justify-center rounded-lg lg:hidden"
          style={{ color: 'var(--text-muted)' }}
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Prominent New Button */}
      <div className="px-3 pb-2">
        <button
          type="button"
          onClick={() => {
            onNewConversation(selectedProjectFilter);
            onCloseMobile();
          }}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white shadow-sm transition active:scale-[0.99]"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Plus className="h-4 w-4" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="px-3 pb-2">
        <div
          className="flex h-9 items-center gap-2 rounded-xl border px-2.5"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <Search className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations..."
            className="w-full bg-transparent text-[16px] sm:text-xs outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Projects & Plugins Quick Section */}
      <div className="border-b px-3 pb-2" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center justify-between py-1">
          <button
            type="button"
            onClick={() => setProjectsExpanded((e) => !e)}
            className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            {projectsExpanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
            <span>Projects</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewProject}
            className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium transition hover:bg-white/10"
            style={{ color: 'var(--accent)' }}
            title="Create new project"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </div>

        {projectsExpanded && (
          <div className="mt-1 space-y-0.5 max-h-36 overflow-y-auto custom-scrollbar">
            {selectedProjectFilter && (
              <button
                type="button"
                onClick={() => onSelectProjectFilter(null)}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs font-medium transition"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                <span>← Show All Chats</span>
                <span className="text-[10px]">{conversations.length}</span>
              </button>
            )}

            {projects.length === 0 ? (
              <button
                type="button"
                onClick={onOpenNewProject}
                className="flex w-full items-center gap-2 rounded-lg border border-dashed px-2.5 py-1.5 text-xs transition hover:opacity-90"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <FolderKanban className="h-3.5 w-3.5" />
                <span>Create a project folder...</span>
              </button>
            ) : (
              projects.map((proj) => {
                const isSelected = selectedProjectFilter === proj.id;
                const count = projectCountMap.get(proj.id) || 0;
                return (
                  <div
                    key={proj.id}
                    className="group flex items-center justify-between rounded-lg px-2 py-1.5 text-xs transition"
                    style={{
                      backgroundColor: isSelected ? 'var(--bg-hover)' : 'transparent',
                      color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onSelectProjectFilter(isSelected ? null : proj.id)
                      }
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px]"
                        style={{ backgroundColor: `${proj.color}25`, color: proj.color }}
                      >
                        {proj.icon || '📁'}
                      </span>
                      <span className="truncate font-medium">{proj.name}</span>
                    </button>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {count}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditProject(proj)}
                        className="rounded p-1 opacity-70 transition hover:bg-white/10 sm:opacity-0 sm:group-hover:opacity-100"
                        title="Edit project"
                      >
                        <Edit2 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(proj.id)}
                        className="rounded p-1 opacity-70 transition hover:bg-red-500/15 hover:text-red-400 sm:opacity-0 sm:group-hover:opacity-100"
                        title="Delete project"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Plugins Button */}
        <button
          type="button"
          onClick={onOpenPlugins}
          className="mt-2 flex h-9 w-full items-center justify-between rounded-xl px-2.5 text-xs font-medium transition hover:opacity-95"
          style={{
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-primary)',
          }}
        >
          <span className="flex items-center gap-2">
            <Plug className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            <span>Plugins & Tools</span>
          </span>
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            {activePluginCount} active
          </span>
        </button>
      </div>

      {/* Scrollable Chat History */}
      <div className="custom-scrollbar flex-1 overflow-y-auto px-2 py-2">
        {groupedConversations.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            No conversations found.
          </div>
        ) : (
          groupedConversations.map((group) => (
            <div key={group.label} className="mb-3">
              <div
                className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((conv) => {
                  const isActive = conv.id === activeConversationId;
                  const proj = conv.projectId
                    ? projects.find((p) => p.id === conv.projectId)
                    : undefined;
                  const isMenuOpen = menuOpenId === conv.id;

                  return (
                    <div key={conv.id} className="relative">
                      <div
                        className="group flex items-center gap-1 rounded-xl px-2 py-2 text-xs transition"
                        style={{
                          backgroundColor: isActive ? 'var(--bg-hover)' : 'transparent',
                          color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                        }}
                      >
                        {renamingId === conv.id ? (
                          <div className="flex flex-1 items-center gap-1">
                            <input
                              type="text"
                              value={renameText}
                              onChange={(e) => setRenameText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitRename(conv.id);
                                if (e.key === 'Escape') setRenamingId(null);
                              }}
                              autoFocus
                              className="w-full rounded bg-black/20 px-2 py-1 text-xs outline-none"
                              style={{ color: 'var(--text-primary)' }}
                            />
                            <button
                              type="button"
                              onClick={() => commitRename(conv.id)}
                              className="rounded p-1 text-emerald-400"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onSelectConversation(conv.id);
                                setMenuOpenId(null);
                                onCloseMobile();
                              }}
                              className="flex min-w-0 flex-1 items-center gap-2 text-left"
                            >
                              {conv.pinned ? (
                                <Pin
                                  className="h-3.5 w-3.5 shrink-0"
                                  style={{ color: 'var(--accent)' }}
                                />
                              ) : (
                                <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-60" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="truncate font-medium">{conv.title}</div>
                                {proj && (
                                  <div
                                    className="truncate text-[10px]"
                                    style={{ color: proj.color }}
                                  >
                                    {proj.icon} {proj.name}
                                  </div>
                                )}
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuOpenId(isMenuOpen ? null : conv.id);
                              }}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg opacity-75 transition hover:bg-white/10 sm:opacity-0 sm:group-hover:opacity-100"
                              style={{
                                opacity: isMenuOpen || isActive ? 1 : undefined,
                                color: 'var(--text-muted)',
                              }}
                              aria-label="Conversation options"
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>

                      {isMenuOpen && (
                        <div
                          className="absolute right-2 top-10 z-40 w-48 overflow-hidden rounded-xl border p-1 shadow-xl"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-strong)',
                            boxShadow: 'var(--shadow-card)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateConversation(conv.id, (c) => ({ ...c, pinned: !c.pinned }));
                              setMenuOpenId(null);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {conv.pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                            <span>{conv.pinned ? 'Unpin' : 'Pin to top'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setRenameText(conv.title);
                              setRenamingId(conv.id);
                              setMenuOpenId(null);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                            <span>Rename</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleExportChatMarkdown(conv)}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Export .md</span>
                          </button>

                          {projects.length > 0 && (
                            <div
                              className="my-1 border-t pt-1"
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              <div
                                className="px-2.5 py-0.5 text-[10px] font-semibold uppercase"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                Move to Project
                              </div>
                              {conv.projectId && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUpdateConversation(conv.id, (c) => ({ ...c, projectId: null }));
                                    setMenuOpenId(null);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1 text-left text-xs hover:bg-white/10"
                                  style={{ color: 'var(--text-secondary)' }}
                                >
                                  <span>— No Project</span>
                                </button>
                              )}
                              {projects.map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => {
                                    onUpdateConversation(conv.id, (c) => ({ ...c, projectId: p.id }));
                                    setMenuOpenId(null);
                                  }}
                                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1 text-left text-xs hover:bg-white/10"
                                  style={{ color: 'var(--text-primary)' }}
                                >
                                  <span className="truncate">
                                    {p.icon} {p.name}
                                  </span>
                                  {conv.projectId === p.id && (
                                    <Check className="h-3 w-3" style={{ color: 'var(--accent)' }} />
                                  )}
                                </button>
                              ))}
                            </div>
                          )}

                          <div
                            className="my-1 border-t pt-1"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteConversation(conv.id);
                                setMenuOpenId(null);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-red-400 hover:bg-red-500/15"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete Chat</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Bottom Settings Tab */}
      <div
        className="border-t p-2.5"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <button
          type="button"
          onClick={() => onOpenSettings('keys')}
          className="flex w-full items-center justify-between gap-2.5 rounded-xl border p-2.5 text-left transition hover:opacity-95"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base"
              style={{ backgroundColor: 'var(--accent-soft)' }}
            >
              {settings.profile.avatarEmoji || '✨'}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                {settings.profile.displayName || 'Guest User'}
              </div>
              <div className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {THEME_PRESETS[settings.themePreset]?.name} · {configuredKeysCount} API key
                {configuredKeysCount === 1 ? '' : 's'}
              </div>
            </div>
          </div>
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Settings className="h-4 w-4" />
          </div>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop docked collapsible sidebar */}
      <div
        className={`hidden h-full transition-all duration-200 lg:block ${
          open ? 'w-72 opacity-100' : 'w-0 overflow-hidden opacity-0'
        }`}
      >
        {sidebarContent}
      </div>

      {/* Mobile / iPad Portrait / Narrow Google Sites overlay drawer */}
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
