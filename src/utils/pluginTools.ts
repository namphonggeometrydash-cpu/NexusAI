import { PluginConfig } from '../types/chat';

function safeEvaluateMathExpression(expr: string): number | null {
  // Strictly permit only basic math operators, digits, decimals, parens, and Math.* constants/functions
  const cleaned = expr.trim();
  if (!cleaned || cleaned.length > 120) return null;
  if (!/^[0-9+\-*/().%\s^a-zA-Z,]+$/.test(cleaned)) return null;

  const normalized = cleaned
    .replace(/\^/g, '**')
    .replace(/\bpi\b/gi, 'Math.PI')
    .replace(/\be\b/g, 'Math.E')
    .replace(/\b(sqrt|sin|cos|tan|log|abs|round|floor|ceil|pow|min|max)\b/gi, (_, fn: string) =>
      `Math.${fn.toLowerCase()}`
    );

  // Reject any identifier other than Math.<method/const>
  const stripped = normalized.replace(/Math\.(PI|E|sqrt|sin|cos|tan|log|abs|round|floor|ceil|pow|min|max)/g, '');
  if (/[a-zA-Z_$]/.test(stripped)) return null;

  try {
    const fn = new Function(`"use strict"; return (${normalized});`) as () => unknown;
    const result = fn();
    if (typeof result === 'number' && Number.isFinite(result)) {
      return result;
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchWikipediaSummary(query: string, signal?: AbortSignal): Promise<string | null> {
  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      query
    )}&srlimit=2&format=json&origin=*`;
    const res = await fetch(searchUrl, { signal });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      query?: { search?: Array<{ title: string; snippet: string }> };
    };
    const hits = data?.query?.search;
    if (!hits || hits.length === 0) return null;

    const topTitle = hits[0].title;
    const summaryRes = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topTitle)}`,
      { signal }
    );
    if (!summaryRes.ok) return null;
    const summary = (await summaryRes.json()) as { title?: string; extract?: string; content_urls?: { desktop?: { page?: string } } };
    if (!summary.extract) return null;
    return `[Wikipedia: ${summary.title || topTitle}]\n${summary.extract}\nURL: ${summary.content_urls?.desktop?.page || ''}`;
  } catch {
    return null;
  }
}

export async function runEnabledPluginTools(
  prompt: string,
  activePlugins: PluginConfig[],
  signal?: AbortSignal
): Promise<string> {
  const sections: string[] = [];

  for (const plugin of activePlugins) {
    if (plugin.builtInTool === 'calculator') {
      const explicitCmd = /^\/calc\s+(.+)$/im.exec(prompt);
      const mathPattern = /(\d+(?:\.\d+)?(?:\s*[+\-*/^%]\s*\d+(?:\.\d+)?)+)/g;
      const candidates: string[] = [];
      if (explicitCmd?.[1]) candidates.push(explicitCmd[1]);
      let match: RegExpExecArray | null;
      while ((match = mathPattern.exec(prompt)) !== null) {
        if (candidates.length < 3) candidates.push(match[1]);
      }

      const evaluated: string[] = [];
      for (const expr of candidates) {
        const val = safeEvaluateMathExpression(expr);
        if (val !== null) {
          evaluated.push(`${expr.trim()} = ${val}`);
        }
      }
      if (evaluated.length > 0) {
        sections.push(`[Local Calculator Tool Results]\n${evaluated.join('\n')}`);
      }
    }

    if (plugin.builtInTool === 'wikipedia') {
      const wikiCmd = /^\/wiki\s+(.+)$/im.exec(prompt);
      const query = wikiCmd?.[1]?.trim() || prompt.replace(/[^\w\s-]/g, ' ').trim().slice(0, 80);
      if (query.length >= 3) {
        const wikiText = await fetchWikipediaSummary(query, signal);
        if (wikiText) {
          sections.push(wikiText);
        }
      }
    }
  }

  return sections.join('\n\n');
}
