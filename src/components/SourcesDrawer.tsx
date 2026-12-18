import React, { useRef, useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  Edit3,
  FileText,
  FileUp,
  Globe,
  FolderKanban,
  MessageSquare,
  Plus,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { Project, SourceItem, SourceScope } from '../types/chat';
import { parseSourceFile } from '../utils/pdfParser';
import { formatTokens } from '../utils/tokens';

interface SourcesDrawerProps {
  open: boolean;
  onClose: () => void;
  sources: SourceItem[];
  activeProject: Project | null;
  onAddSource: (input: {
    title: string;
    type: SourceItem['type'];
    content: string;
    scope: SourceScope;
    pageCount?: number;
  }) => void;
  onToggleSource: (id: string) => void;
  onUpdateSource: (id: string, patch: Partial<SourceItem>) => void;
  onDeleteSource: (id: string) => void;
  onSendQuickSourcePrompt: (prompt: string) => void;
}

export const SourcesDrawer: React.FC<SourcesDrawerProps> = ({
  open,
  onClose,
  sources,
  activeProject,
  onAddSource,
  onToggleSource,
  onUpdateSource,
  onDeleteSource,
  onSendQuickSourcePrompt,
}) => {
  const [tab, setTab] = useState<'list' | 'paste'>('list');
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteContent, setPasteContent] = useState('');
  const [selectedScope, setSelectedScope] = useState<SourceScope>('chat');
  const [isParsing, setIsParsing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [inspectingSource, setInspectingSource] = useState<SourceItem | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const activeSources = sources.filter((s) => s.enabled);
  const totalActiveTokens = activeSources.reduce((acc, s) => acc + s.tokenEstimate, 0);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    setIsParsing(true);

    try {
      for (const file of Array.from(fileList)) {
        const parsed = await parseSourceFile(file);
        onAddSource({
          title: parsed.title,
          type: parsed.type,
          content: parsed.content,
          scope: selectedScope === 'project' && !activeProject ? 'chat' : selectedScope,
          pageCount: parsed.pageCount,
        });
      }
      setTab('list');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to parse file.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleAddPaste = () => {
    const content = pasteContent.trim();
    if (!content) return;
    onAddSource({
      title: pasteTitle.trim() || `Note (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`,
      type: 'paste',
      content,
      scope: selectedScope === 'project' && !activeProject ? 'chat' : selectedScope,
    });
    setPasteTitle('');
    setPasteContent('');
    setTab('list');
  };

  const scopeBadge = (scope: SourceScope) => {
    if (scope === 'global') return { label: 'All Chats', icon: Globe };
    if (scope === 'project') return { label: 'Project', icon: FolderKanban };
    return { label: 'This Chat', icon: MessageSquare };
  };

  const drawerBody = (
    <div
      className="flex h-full w-full flex-col border-l sm:w-[370px]"
      style={{
        backgroundColor: 'var(--bg-sidebar)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Header */}
      <div
        className="flex h-14 shrink-0 items-center justify-between border-b px-4"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4" style={{ color: 'var(--accent)' }} />
          <div>
            <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              Sources & Knowledge Base
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {activeSources.length} active · ~{formatTokens(totalActiveTokens)} tokens injected
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/10"
          style={{ color: 'var(--text-muted)' }}
          aria-label="Close Sources drawer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Mode Tabs + Scope Selector */}
      <div className="border-b p-3 space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="grid grid-cols-2 gap-1.5 rounded-xl p-1" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <button
            type="button"
            onClick={() => setTab('list')}
            className="rounded-lg py-1.5 text-xs font-semibold transition"
            style={{
              backgroundColor: tab === 'list' ? 'var(--bg-elevated)' : 'transparent',
              color: tab === 'list' ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            Sources ({sources.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('paste')}
            className="rounded-lg py-1.5 text-xs font-semibold transition"
            style={{
              backgroundColor: tab === 'paste' ? 'var(--bg-elevated)' : 'transparent',
              color: tab === 'paste' ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            + Paste Text
          </button>
        </div>

        {/* Scope Selector */}
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span style={{ color: 'var(--text-muted)' }}>New source scope:</span>
          <div className="flex items-center gap-1">
            {(['chat', ...(activeProject ? ['project'] : []), 'global'] as SourceScope[]).map(
              (sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setSelectedScope(sc)}
                  className="rounded-md px-2 py-1 text-[11px] font-medium capitalize transition"
                  style={{
                    backgroundColor: selectedScope === sc ? 'var(--accent-soft)' : 'var(--bg-surface)',
                    color: selectedScope === sc ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  {sc === 'chat' ? 'This Chat' : sc === 'project' ? 'Project' : 'Global'}
                </button>
              )
            )}
          </div>
        </div>

        {/* File Dropzone */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".txt,.md,.markdown,.pdf,.csv,.json"
          className="hidden"
          onChange={(e) => {
            void handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            void handleFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-3 py-3 text-center transition hover:opacity-90"
          style={{
            borderColor: isDragging ? 'var(--accent)' : 'var(--border-strong)',
            backgroundColor: isDragging ? 'var(--accent-soft)' : 'var(--bg-surface)',
          }}
        >
          <FileUp className="mb-1 h-4 w-4" style={{ color: 'var(--accent)' }} />
          <div className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
            {isParsing ? 'Extracting document text...' : 'Upload .pdf, .md, .txt, .csv, .json'}
          </div>
          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
            Tap to choose from iPad Files or drop here
          </div>
        </div>

        {uploadError && (
          <div className="rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-300">
            {uploadError}
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="custom-scrollbar flex-1 overflow-y-auto p-3">
        {tab === 'paste' ? (
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Source Title
              </label>
              <input
                type="text"
                value={pasteTitle}
                onChange={(e) => setPasteTitle(e.target.value)}
                placeholder="e.g., Biology Lecture Notes Ch. 4"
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
                Content
              </label>
              <textarea
                value={pasteContent}
                onChange={(e) => setPasteContent(e.target.value)}
                rows={9}
                placeholder="Paste articles, notes, syllabus, code snippets, or textbook excerpts..."
                className="custom-scrollbar w-full resize-none rounded-xl border p-3 text-[16px] sm:text-xs leading-relaxed outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <button
              type="button"
              onClick={handleAddPaste}
              disabled={!pasteContent.trim()}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-semibold text-white transition disabled:opacity-40"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="h-4 w-4" />
              <span>Add Source to Knowledge Base</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {sources.length === 0 ? (
              <div className="rounded-2xl border border-dashed p-6 text-center" style={{ borderColor: 'var(--border-subtle)' }}>
                <BookOpen className="mx-auto mb-2 h-6 w-6 opacity-50" style={{ color: 'var(--text-muted)' }} />
                <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  No sources yet
                </div>
                <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Add PDFs, Markdown notes, or pasted text to ground your AI chats like NotebookLM.
                </p>
              </div>
            ) : (
              sources.map((src) => {
                const sb = scopeBadge(src.scope);
                const ScopeIcon = sb.icon;
                return (
                  <div
                    key={src.id}
                    className="rounded-xl border p-2.5 transition"
                    style={{
                      backgroundColor: src.enabled ? 'var(--bg-surface)' : 'transparent',
                      borderColor: src.enabled ? 'var(--accent-ring)' : 'var(--border-subtle)',
                      opacity: src.enabled ? 1 : 0.7,
                    }}
                  >
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => onToggleSource(src.id)}
                        className="mt-0.5 shrink-0"
                        style={{ color: src.enabled ? 'var(--accent)' : 'var(--text-muted)' }}
                        title={src.enabled ? 'Disable source' : 'Enable source'}
                      >
                        {src.enabled ? (
                          <CheckSquare className="h-4 w-4" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => {
                            setInspectingSource(src);
                            setEditDraft(src.content);
                          }}
                          className="w-full text-left"
                        >
                          <div className="flex items-center gap-1.5">
                            <FileText className="h-3.5 w-3.5 shrink-0 opacity-70" />
                            <span
                              className="truncate text-xs font-semibold hover:underline"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {src.title}
                            </span>
                          </div>
                        </button>

                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          <span className="uppercase font-semibold">{src.type}</span>
                          <span>·</span>
                          <span>~{formatTokens(src.tokenEstimate)} tok</span>
                          {src.pageCount && (
                            <>
                              <span>·</span>
                              <span>{src.pageCount}p</span>
                            </>
                          )}
                          <span
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5"
                            style={{ backgroundColor: 'var(--bg-elevated)' }}
                          >
                            <ScopeIcon className="h-2.5 w-2.5" />
                            {sb.label}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setInspectingSource(src);
                            setEditDraft(src.content);
                          }}
                          className="rounded-lg p-1.5 hover:bg-white/10"
                          style={{ color: 'var(--text-muted)' }}
                          title="View or edit text"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSource(src.id)}
                          className="rounded-lg p-1.5 hover:bg-red-500/15 hover:text-red-400"
                          style={{ color: 'var(--text-muted)' }}
                          title="Remove source"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* NotebookLM Quick Actions Footer */}
      {activeSources.length > 0 && (
        <div
          className="shrink-0 border-t p-3"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
            <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            <span>Quick Synthesis</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              {
                label: 'Summarize',
                prompt: 'Summarize all active sources cleanly with [Source: Title] citations.',
              },
              {
                label: 'Study Guide',
                prompt: 'Turn my active sources into a concise study guide with key terms and quiz questions.',
              },
              {
                label: 'Key Facts',
                prompt: 'List the top 10 most important facts or takeaways from my active sources.',
              },
            ].map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => onSendQuickSourcePrompt(q.prompt)}
                className="rounded-lg border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-90"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Inspect / Edit Source Sub-Modal */}
      {inspectingSource && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div
            className="flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <div
              className="flex items-center justify-between border-b px-4 py-3"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="truncate text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                {inspectingSource.title}
              </div>
              <button
                type="button"
                onClick={() => setInspectingSource(null)}
                className="rounded-lg p-1 hover:bg-white/10"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden p-4">
              <textarea
                value={editDraft}
                onChange={(e) => setEditDraft(e.target.value)}
                className="custom-scrollbar h-full min-h-[300px] w-full resize-none rounded-xl border p-3 font-mono text-xs leading-relaxed outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
            <div
              className="flex items-center justify-between border-t px-4 py-3"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {editDraft.length.toLocaleString()} chars (~{formatTokens(Math.ceil(editDraft.length / 4))} tok)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setInspectingSource(null)}
                  className="rounded-xl px-3 py-1.5 text-xs font-medium"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSource(inspectingSource.id, { content: editDraft });
                    setInspectingSource(null);
                  }}
                  className="rounded-xl px-4 py-1.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <div className="hidden h-full shrink-0 xl:block">{drawerBody}</div>
      <div className="fixed inset-0 z-40 flex justify-end xl:hidden">
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />
        <div className="relative z-10 h-full w-full max-w-sm">{drawerBody}</div>
      </div>
    </>
  );
};
