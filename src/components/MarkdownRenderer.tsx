import React, { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import { CodeBlock } from './CodeBlock';

interface MarkdownRendererProps {
  content: string;
  isStreaming?: boolean;
}

function extractRawText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractRawText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractRawText(node.props.children);
  }
  return '';
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = React.memo(
  ({ content, isStreaming }) => {
    const components = useMemo(
      () => ({
        pre({ children }: { children?: React.ReactNode }) {
          return <>{children}</>;
        },
        code({
          className,
          children,
          ...props
        }: React.HTMLAttributes<HTMLElement> & { children?: React.ReactNode }) {
          const match = /language-([\w-]+)/.exec(className || '');
          const rawText = extractRawText(children).replace(/\n$/, '');
          const isBlock = Boolean(match) || rawText.includes('\n');

          if (!isBlock) {
            return (
              <code className={className} {...props}>
                {children}
              </code>
            );
          }

          return (
            <CodeBlock language={match?.[1] || 'code'} rawText={rawText}>
              <code className={className || 'hljs'} {...props}>
                {children}
              </code>
            </CodeBlock>
          );
        },
        a({
          href,
          children,
          ...props
        }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { children?: React.ReactNode }) {
          return (
            <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
              {children}
            </a>
          );
        },
      }),
      []
    );

    return (
      <div className="markdown-body">
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkMath]}
          rehypePlugins={[rehypeKatex, [rehypeHighlight, { detect: true, ignoreMissing: true }]]}
          components={components}
        >
          {content}
        </ReactMarkdown>
        {isStreaming && <span className="streaming-cursor" aria-hidden="true" />}
      </div>
    );
  }
);

MarkdownRenderer.displayName = 'MarkdownRenderer';
