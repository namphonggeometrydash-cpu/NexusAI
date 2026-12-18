import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  BookOpen,
  Brain,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Plug,
  Square,
  X,
} from 'lucide-react';
import { Attachment, ModelInfo, ThinkingEffort } from '../types/chat';
import { createId, estimateTokens, formatTokens } from '../utils/tokens';

interface ChatComposerProps {
  isStreaming: boolean;
  onSend: (text: string, attachments: Attachment[]) => void;
  onStop: () => void;
  sendOnEnter: boolean;
  currentModel?: ModelInfo;
  thinkingEffort: ThinkingEffort;
  onCycleThinking: () => void;
  activeSourcesCount: number;
  activeSourcesTokens: number;
  onOpenSources: () => void;
  activePluginsCount: number;
  onOpenPlugins: () => void;
  quickDraft?: string;
  onClearQuickDraft?: () => void;
}

export const ChatComposer: React.FC<ChatComposerProps> = ({
  isStreaming,
  onSend,
  onStop,
  sendOnEnter,
  currentModel,
  thinkingEffort,
  onCycleThinking,
  activeSourcesCount,
  activeSourcesTokens,
  onOpenSources,
  activePluginsCount,
  onOpenPlugins,
  quickDraft,
  onClearQuickDraft,
}) => {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (quickDraft) {
      setInput(quickDraft);
      onClearQuickDraft?.();
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  }, [quickDraft, onClearQuickDraft]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const handleSubmit = () => {
    if (isStreaming) {
      onStop();
      return;
    }
    const trimmed = input.trim();
    if (!trimmed && attachments.length === 0) return;
    onSend(trimmed, attachments);
    setInput('');
    setAttachments([]);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files) return;
    const next: Attachment[] = [];

    for (const file of Array.from(files)) {
      if (file.type.startsWith('image/')) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(file);
        });
        next.push({
          id: createId('att'),
          name: file.name,
          type: 'image',
          mimeType: file.type,
          dataUrl,
          size: file.size,
        });
      } else {
        const textContent = await file.text();
        next.push({
          id: createId('att'),
          name: file.name,
          type: 'text',
          mimeType: file.type || 'text/plain',
          textContent: textContent.slice(0, 60000),
          size: file.size,
        });
      }
    }
    setAttachments((prev) => [...prev, ...next]);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles: File[] = [];
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) imageFiles.push(f);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      const dt = new DataTransfer();
      imageFiles.forEach((f) => dt.items.add(f));
      void handleFilesSelected(dt.files);
    }
  };

  const canSend = isStreaming || input.trim().length > 0 || attachments.length > 0;

  return (
    <div className="shrink-0 px-3 pb-3 pt-1 sm:px-6 sm:pb-4">
      <div className="mx-auto max-w-3xl">
        {/* Active Context Strip */}
        {(activeSourcesCount > 0 || activePluginsCount > 0 || attachments.length > 0) && (
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            {activeSourcesCount > 0 && (
              <button
                type="button"
                onClick={onOpenSources}
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent-ring)',
                  color: 'var(--accent)',
                }}
              >
                <BookOpen className="h-3 w-3" />
                <span>
                  {activeSourcesCount} source{activeSourcesCount === 1 ? '' : 's'} (~
                  {formatTokens(activeSourcesTokens)} tok)
                </span>
              </button>
            )}

            {activePluginsCount > 0 && (
              <button
                type="button"
                onClick={onOpenPlugins}
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-90"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Plug className="h-3 w-3" style={{ color: 'var(--accent)' }} />
                <span>
                  {activePluginsCount} plugin{activePluginsCount === 1 ? '' : 's'}
                </span>
              </button>
            )}

            {attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {att.type === 'image' ? (
                  <ImageIcon className="h-3 w-3 text-sky-400" />
                ) : (
                  <FileText className="h-3 w-3 text-emerald-400" />
                )}
                <span className="max-w-[140px] truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                  className="rounded-full p-0.5 hover:bg-white/15"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Composer Box */}
        <div
          className="rounded-2xl border p-2.5 shadow-lg transition-colors focus-within:ring-1"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-strong)',
            boxShadow: 'var(--shadow-card)',
            // @ts-expect-error CSS custom ring var
            '--tw-ring-color': 'var(--accent-ring)',
          }}
        >
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={handlePaste}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && sendOnEnter && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!isStreaming) handleSubmit();
              } else if (e.key === 'Enter' && !sendOnEnter && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                if (!isStreaming) handleSubmit();
              }
            }}
            rows={1}
            placeholder={
              currentModel
                ? `Message ${currentModel.name}... (${sendOnEnter ? 'Enter to send' : 'Cmd/Ctrl+Enter to send'})`
                : 'Ask anything...'
            }
            className="custom-scrollbar max-h-44 w-full resize-none bg-transparent px-1.5 py-1 text-[16px] leading-relaxed outline-none sm:text-[15px]"
            style={{ color: 'var(--text-primary)' }}
          />

          <div className="mt-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,.txt,.md,.csv,.json,.js,.ts,.py,.html,.css"
                className="hidden"
                onChange={(e) => {
                  void handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition hover:bg-white/10"
                style={{ color: 'var(--text-secondary)' }}
                title="Attach image or text file"
              >
                <Paperclip className="h-4 w-4" />
                <span className="hidden sm:inline">Attach</span>
              </button>

              <button
                type="button"
                onClick={onOpenSources}
                className="flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition hover:bg-white/10"
                style={{
                  color: activeSourcesCount > 0 ? 'var(--accent)' : 'var(--text-secondary)',
                }}
                title="Knowledge Base Sources"
              >
                <BookOpen className="h-4 w-4" />
                <span className="hidden sm:inline">Sources</span>
              </button>

              <button
                type="button"
                onClick={onCycleThinking}
                className="flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-medium transition hover:bg-white/10"
                style={{
                  color: thinkingEffort !== 'off' ? 'var(--accent)' : 'var(--text-muted)',
                }}
                title="Click to cycle thinking effort"
              >
                <Brain className="h-4 w-4" />
                <span className="capitalize">{thinkingEffort}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {input.length > 0 && (
                <span className="hidden text-[11px] sm:inline" style={{ color: 'var(--text-muted)' }}>
                  ~{formatTokens(estimateTokens(input))} tok
                </span>
              )}

              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canSend}
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
                  canSend ? 'cursor-pointer shadow-sm active:scale-95' : 'cursor-not-allowed opacity-40'
                }`}
                style={{
                  backgroundColor: isStreaming ? '#ef4444' : 'var(--accent)',
                  color: '#ffffff',
                }}
                title={isStreaming ? 'Interrupt / Stop generation' : 'Send message'}
                aria-label={isStreaming ? 'Interrupt generation' : 'Send message'}
              >
                {isStreaming ? (
                  <Square className="h-4 w-4 fill-current" />
                ) : (
                  <ArrowUp className="h-4 w-4 stroke-[2.5]" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
