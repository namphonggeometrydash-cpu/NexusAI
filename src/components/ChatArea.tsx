import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  BookOpen,
  Code2,
  KeyRound,
  Lightbulb,
  Sparkles,
  Table2,
} from 'lucide-react';
import { PROVIDER_META } from '../data/models';
import { AppSettings, Message, ModelInfo, SourceItem } from '../types/chat';
import { MessageBubble } from './MessageBubble';

interface ChatAreaProps {
  messages: Message[];
  models: ModelInfo[];
  currentModel?: ModelInfo;
  settings: AppSettings;
  activeSources: SourceItem[];
  onQuickPrompt: (prompt: string) => void;
  onRegenerateMessage: (assistantMsgId: string) => void;
  onDeleteMessage: (msgId: string) => void;
  onEditUserMessage: (msgId: string, newContent: string) => void;
  onOpenApiKeys: () => void;
  onOpenSources: () => void;
  onEnableProxyAndRetry: (assistantMsgId: string) => void;
  onSwitchToDemoAndRetry: (assistantMsgId: string) => void;
}

const GENERAL_STARTERS = [
  {
    icon: Code2,
    title: 'Interactive HTML Preview',
    prompt:
      'Build a clean interactive Pomodoro timer widget in a single HTML file with modern styling so I can preview it right here.',
  },
  {
    icon: Lightbulb,
    title: 'Explain Clearly',
    prompt:
      'Explain how transformer attention works using an intuitive analogy, a summary table, and the key scaled dot-product formula.',
  },
  {
    icon: Table2,
    title: 'Compare Options',
    prompt:
      'Compare Gemini, Claude, and GPT models in a clear Markdown table covering coding, reasoning, long context, and best use cases.',
  },
  {
    icon: Sparkles,
    title: 'Study Quiz Generator',
    prompt:
      'Give me a 5-question active recall quiz on cellular respiration with hints and step-by-step explanations.',
  },
];

const SOURCE_STARTERS = [
  {
    title: 'Executive Summary',
    prompt:
      'Summarize all enabled Knowledge Base sources with key themes and inline [Source: Title] citations.',
  },
  {
    title: 'Study Guide & Flashcards',
    prompt:
      'Create a structured study guide and 6 Q&A flashcards grounded strictly in my enabled sources.',
  },
  {
    title: 'Extract Action Items',
    prompt:
      'Extract all action items, key dates, definitions, and open questions from my enabled sources.',
  },
  {
    title: 'Quiz Me on Sources',
    prompt:
      'Quiz me with 5 challenging questions based only on my enabled sources, and wait for my answers.',
  },
];

export const ChatArea: React.FC<ChatAreaProps> = ({
  messages,
  models,
  currentModel,
  settings,
  activeSources,
  onQuickPrompt,
  onRegenerateMessage,
  onDeleteMessage,
  onEditUserMessage,
  onOpenApiKeys,
  onOpenSources,
  onEnableProxyAndRetry,
  onSwitchToDemoAndRetry,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [userScrolledUp, setUserScrolledUp] = useState(false);

  const isStreaming = messages.some((m) => m.status === 'streaming');

  const scrollToBottom = (smooth = true) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto',
    });
    setUserScrolledUp(false);
  };

  useEffect(() => {
    if (!settings.autoScroll || userScrolledUp) return;
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, settings.autoScroll, userScrolledUp, isStreaming]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setUserScrolledUp(distanceFromBottom > 80);
  };

  const currentProviderNeedsKey =
    currentModel &&
    currentModel.provider !== 'demo' &&
    currentModel.provider !== 'custom' &&
    !settings.providers[currentModel.provider]?.apiKey?.trim();

  return (
    <div className="relative flex-1 overflow-hidden">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="custom-scrollbar h-full overflow-y-auto px-3 py-4 sm:px-6"
      >
        {messages.length === 0 ? (
          <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center py-6">
            <div
              className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border shadow-sm"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent-ring)',
                color: 'var(--accent)',
              }}
            >
              <Sparkles className="h-7 w-7" />
            </div>

            <h1
              className="text-center text-2xl font-bold tracking-tight sm:text-3xl"
              style={{ color: 'var(--text-primary)' }}
            >
              {settings.profile.displayName && settings.profile.displayName !== 'Guest User'
                ? `Hello, ${settings.profile.displayName}`
                : 'Multi-Model AI Workspace'}
            </h1>
            <p
              className="mt-2 max-w-lg text-center text-sm"
              style={{ color: 'var(--text-secondary)' }}
            >
              Switch freely between Gemini, ChatGPT, Claude, OpenRouter, and custom BYOK endpoints—no
              sign-in forced, built for iPad & Google Sites embeds.
            </p>

            {/* Quick Key Prompt if current model has no key */}
            {currentProviderNeedsKey && currentModel && (
              <div
                className="mt-4 flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border px-4 py-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-secondary)',
                }}
              >
                <KeyRound className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>
                  <strong>{PROVIDER_META[currentModel.provider].name}</strong> needs a BYOK API key
                  before sending.
                </span>
                <button
                  type="button"
                  onClick={onOpenApiKeys}
                  className="rounded-lg px-2.5 py-1 font-semibold text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Add Key
                </button>
              </div>
            )}

            {/* NotebookLM-style Source Starters if sources active */}
            {activeSources.length > 0 ? (
              <div className="mt-7 w-full">
                <div className="mb-2.5 flex items-center justify-between">
                  <span
                    className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--accent)' }}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Grounded in {activeSources.length} Active Source
                    {activeSources.length === 1 ? '' : 's'}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenSources}
                    className="text-xs font-medium hover:underline"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Manage Sources →
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {SOURCE_STARTERS.map((card) => (
                    <button
                      key={card.title}
                      type="button"
                      onClick={() => onQuickPrompt(card.prompt)}
                      className="rounded-2xl border p-3.5 text-left transition hover:scale-[1.01]"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {card.title}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                        {card.prompt}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mt-7 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                {GENERAL_STARTERS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => onQuickPrompt(item.prompt)}
                      className="flex items-start gap-3 rounded-2xl border p-3.5 text-left transition hover:scale-[1.01]"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div
                        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent)',
                        }}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div
                          className="text-xs font-semibold"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {item.title}
                        </div>
                        <p
                          className="mt-1 line-clamp-2 text-xs"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {item.prompt}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="mx-auto max-w-3xl divide-y divide-transparent">
            {messages.map((msg) => {
              const modelInfo = models.find((m) => m.id === msg.modelId);
              return (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  modelInfo={modelInfo}
                  settings={settings}
                  onRegenerate={
                    msg.role === 'assistant' ? () => onRegenerateMessage(msg.id) : undefined
                  }
                  onDelete={onDeleteMessage}
                  onEditUserMessage={onEditUserMessage}
                  onOpenApiKeys={onOpenApiKeys}
                  onEnableProxyAndRetry={() => onEnableProxyAndRetry(msg.id)}
                  onSwitchToDemoAndRetry={() => onSwitchToDemoAndRetry(msg.id)}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Floating Scroll to Bottom Button */}
      {userScrolledUp && messages.length > 0 && (
        <button
          type="button"
          onClick={() => scrollToBottom(true)}
          className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-lg transition"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <ArrowDown className="h-3.5 w-3.5" />
          <span>Latest</span>
        </button>
      )}
    </div>
  );
};
