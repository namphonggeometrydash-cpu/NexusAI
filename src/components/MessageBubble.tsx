import React, { useState } from 'react';
import {
  AlertTriangle,
  Brain,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Edit3,
  FileText,
  KeyRound,
  RefreshCw,
  Server,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PROVIDER_META } from '../data/models';
import { AppSettings, Message, ModelInfo } from '../types/chat';
import { copyToClipboard } from '../utils/clipboard';
import { formatTokens } from '../utils/tokens';
import { MarkdownRenderer } from './MarkdownRenderer';

interface MessageBubbleProps {
  message: Message;
  modelInfo?: ModelInfo;
  settings: AppSettings;
  onCopy?: (text: string) => void;
  onRegenerate?: () => void;
  onDelete?: (id: string) => void;
  onEditUserMessage?: (id: string, newContent: string) => void;
  onOpenApiKeys?: () => void;
  onEnableProxyAndRetry?: () => void;
  onSwitchToDemoAndRetry?: () => void;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  modelInfo,
  settings,
  onRegenerate,
  onDelete,
  onEditUserMessage,
  onOpenApiKeys,
  onEnableProxyAndRetry,
  onSwitchToDemoAndRetry,
}) => {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftEdit, setDraftEdit] = useState(message.content);
  const [speaking, setSpeaking] = useState(false);
  const [thinkingExpanded, setThinkingExpanded] = useState(
    settings.showThinkingByDefault || (message.status === 'streaming' && !message.content)
  );

  const isUser = message.role === 'user';
  const isStreaming = message.status === 'streaming';
  const providerMeta = message.provider ? PROVIDER_META[message.provider] : undefined;

  const handleCopy = async () => {
    const ok = await copyToClipboard(message.content);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleSpeak = () => {
    try {
      if (!('speechSynthesis' in window)) return;
      if (speaking) {
        window.speechSynthesis.cancel();
        setSpeaking(false);
        return;
      }
      window.speechSynthesis.cancel();
      const plain = message.content.replace(/```[\s\S]*?```/g, 'code block').replace(/[#*_`]/g, '');
      const utterance = new SpeechSynthesisUtterance(plain);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeaking(false);
    }
  };

  const handleSaveEdit = () => {
    const trimmed = draftEdit.trim();
    if (!trimmed || !onEditUserMessage) return;
    setIsEditing(false);
    onEditUserMessage(message.id, trimmed);
  };

  const densityPad = settings.density === 'compact' ? 'py-2.5' : 'py-4';

  if (isUser) {
    return (
      <div className={`group flex w-full justify-end ${densityPad}`}>
        <div className="flex max-w-[88%] flex-col items-end gap-1.5 sm:max-w-[78%]">
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {message.attachments.map((att) =>
                att.type === 'image' && att.dataUrl ? (
                  <img
                    key={att.id}
                    src={att.dataUrl}
                    alt={att.name}
                    className="max-h-44 max-w-[220px] rounded-xl border object-cover"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  />
                ) : (
                  <div
                    key={att.id}
                    className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    <span className="max-w-[160px] truncate">{att.name}</span>
                  </div>
                )
              )}
            </div>
          )}

          {isEditing ? (
            <div
              className="w-full min-w-[260px] rounded-2xl border p-3 sm:min-w-[380px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--accent)',
              }}
            >
              <textarea
                value={draftEdit}
                onChange={(e) => setDraftEdit(e.target.value)}
                rows={3}
                className="w-full resize-none bg-transparent text-[16px] sm:text-sm outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraftEdit(message.content);
                    setIsEditing(false);
                  }}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Save & Resend
                </button>
              </div>
            </div>
          ) : (
            <div
              className="rounded-2xl rounded-tr-sm px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap"
              style={{
                backgroundColor: 'var(--bg-user-bubble)',
                color: 'var(--text-primary)',
                fontSize: 'var(--app-font-size)',
              }}
            >
              {message.content}
            </div>
          )}

          {!isEditing && (
            <div className="flex items-center gap-1 opacity-80 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
              {settings.showTimestamps && (
                <span className="mr-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {new Date(message.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
              <button
                type="button"
                onClick={handleCopy}
                className="rounded-md p-1.5 transition hover:bg-white/10"
                style={{ color: 'var(--text-muted)' }}
                title="Copy"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
              {onEditUserMessage && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftEdit(message.content);
                    setIsEditing(true);
                  }}
                  className="rounded-md p-1.5 transition hover:bg-white/10"
                  style={{ color: 'var(--text-muted)' }}
                  title="Edit and resend"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(message.id)}
                  className="rounded-md p-1.5 transition hover:bg-red-500/15 hover:text-red-400"
                  style={{ color: 'var(--text-muted)' }}
                  title="Delete message"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`group flex w-full gap-3 ${densityPad}`}>
      <div
        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border text-xs font-semibold"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: providerMeta?.badgeColor || 'var(--accent)',
        }}
      >
        <Sparkles className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1">
        {/* Header Metadata */}
        <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            {modelInfo?.name || message.modelId || 'Assistant'}
          </span>
          {providerMeta && (
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-medium"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {providerMeta.shortName}
            </span>
          )}
          {message.thinkingEffort && message.thinkingEffort !== 'off' && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <Brain className="h-2.5 w-2.5" />
              {message.thinkingEffort}
            </span>
          )}
          {message.status === 'interrupted' && (
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-400">
              Interrupted
            </span>
          )}
          {settings.showTimestamps && (
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {new Date(message.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          )}
        </div>

        {/* Collapsible Thinking Trace */}
        {message.thinking && message.thinking.trim().length > 0 && (
          <div
            className="mb-3 overflow-hidden rounded-xl border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => setThinkingExpanded((prev) => !prev)}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium transition"
              style={{ color: 'var(--text-secondary)' }}
            >
              <span className="flex items-center gap-2">
                <Brain
                  className={`h-3.5 w-3.5 ${isStreaming && !message.content ? 'animate-pulse' : ''}`}
                  style={{ color: 'var(--accent)' }}
                />
                <span>
                  {isStreaming && !message.content
                    ? 'Thinking...'
                    : `Thought process (${formatTokens(Math.ceil(message.thinking.length / 4))} tokens)`}
                </span>
              </span>
              {thinkingExpanded ? (
                <ChevronDown className="h-3.5 w-3.5 opacity-70" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 opacity-70" />
              )}
            </button>
            {thinkingExpanded && (
              <div
                className="custom-scrollbar max-h-64 overflow-y-auto border-t px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                {message.thinking}
              </div>
            )}
          </div>
        )}

        {/* Loading indicator before first byte */}
        {isStreaming && !message.content && !message.thinking && (
          <div className="flex items-center gap-2 py-2 text-sm" style={{ color: 'var(--text-muted)' }}>
            <span className="inline-flex gap-1">
              <span className="h-2 w-2 animate-bounce rounded-full bg-current [animation-delay:-0.2s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-current [animation-delay:-0.1s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-current" />
            </span>
            <span>Connecting to {providerMeta?.shortName || 'model'}...</span>
          </div>
        )}

        {/* Markdown Content */}
        {message.content && (
          <MarkdownRenderer content={message.content} isStreaming={isStreaming} />
        )}

        {/* Error Recovery Card */}
        {message.status === 'error' && (
          <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div className="min-w-0 flex-1">
                <div className="font-medium text-red-300">Model request failed</div>
                <p className="mt-1 text-xs leading-relaxed text-red-200/85 break-words">
                  {message.errorDetail || 'Unable to reach provider endpoint.'}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {onOpenApiKeys && (
                    <button
                      type="button"
                      onClick={onOpenApiKeys}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-red-500/20 px-2.5 py-1.5 text-xs font-medium text-red-100 transition hover:bg-red-500/30"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Check API Keys
                    </button>
                  )}
                  {settings.connectionMode === 'direct' && onEnableProxyAndRetry && (
                    <button
                      type="button"
                      onClick={onEnableProxyAndRetry}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-white/10"
                    >
                      <Server className="h-3.5 w-3.5" />
                      Try Vercel Proxy
                    </button>
                  )}
                  {onSwitchToDemoAndRetry && message.provider !== 'demo' && (
                    <button
                      type="button"
                      onClick={onSwitchToDemoAndRetry}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-white/10"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Use Demo Mode
                    </button>
                  )}
                  {onRegenerate && (
                    <button
                      type="button"
                      onClick={onRegenerate}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-white/10"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Action Bar */}
        {!isStreaming && (message.content || message.status === 'interrupted') && (
          <div className="mt-2 flex flex-wrap items-center gap-1 opacity-90 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs transition hover:bg-white/10"
              style={{ color: 'var(--text-muted)' }}
              title="Copy response"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            {onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs transition hover:bg-white/10"
                style={{ color: 'var(--text-muted)' }}
                title="Regenerate response"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSpeak}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs transition hover:bg-white/10"
              style={{ color: speaking ? 'var(--accent)' : 'var(--text-muted)' }}
              title="Read aloud"
            >
              {speaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(message.id)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs transition hover:bg-red-500/15 hover:text-red-400"
                style={{ color: 'var(--text-muted)' }}
                title="Delete message"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            {settings.showTokenStats && message.content && (
              <span className="ml-auto text-[11px]" style={{ color: 'var(--text-muted)' }}>
                ~{formatTokens(Math.ceil(message.content.length / 4))} tok
                {message.durationMs ? ` · ${(message.durationMs / 1000).toFixed(1)}s` : ''}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
