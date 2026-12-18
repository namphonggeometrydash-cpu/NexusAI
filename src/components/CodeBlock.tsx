import React, { useState } from 'react';
import { Check, Copy, Eye, EyeOff, WrapText } from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';

interface CodeBlockProps {
  language: string;
  rawText: string;
  children: React.ReactNode;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({ language, rawText, children }) => {
  const [copied, setCopied] = useState(false);
  const [wrap, setWrap] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const normalizedLang = (language || 'text').toLowerCase();
  const canPreview = normalizedLang === 'html' || normalizedLang === 'svg';

  const handleCopy = async () => {
    const ok = await copyToClipboard(rawText);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const previewDoc =
    normalizedLang === 'svg'
      ? `<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#fff;">${rawText}</body></html>`
      : rawText;

  return (
    <div
      className="my-3 overflow-hidden rounded-xl border"
      style={{
        backgroundColor: 'var(--code-bg)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div
        className="flex items-center justify-between gap-2 border-b px-3 py-1.5 text-xs"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--text-secondary)',
        }}
      >
        <span className="font-mono font-medium uppercase tracking-wide opacity-90">
          {normalizedLang}
        </span>
        <div className="flex items-center gap-1">
          {canPreview && (
            <button
              type="button"
              onClick={() => setShowPreview((p) => !p)}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition hover:opacity-90"
              style={{
                backgroundColor: showPreview ? 'var(--accent-soft)' : 'transparent',
                color: showPreview ? 'var(--accent)' : 'var(--text-secondary)',
              }}
              title="Toggle live preview"
            >
              {showPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{showPreview ? 'Code' : 'Preview'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setWrap((w) => !w)}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] transition hover:opacity-90"
            style={{
              backgroundColor: wrap ? 'var(--accent-soft)' : 'transparent',
              color: wrap ? 'var(--accent)' : 'var(--text-secondary)',
            }}
            title="Toggle line wrap"
          >
            <WrapText className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Wrap</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition hover:opacity-90"
            style={{
              backgroundColor: copied ? 'var(--accent-soft)' : 'transparent',
              color: copied ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {showPreview && canPreview ? (
        <div className="bg-white">
          <iframe
            title="Code Preview"
            srcDoc={previewDoc}
            sandbox="allow-scripts"
            className="h-64 w-full border-0"
          />
        </div>
      ) : (
        <pre
          className={`custom-scrollbar overflow-x-auto p-3.5 text-[13px] leading-relaxed font-mono ${
            wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
          }`}
        >
          {children}
        </pre>
      )}
    </div>
  );
};
