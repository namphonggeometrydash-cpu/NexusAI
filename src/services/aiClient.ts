import { PROVIDER_META } from '../data/models';
import {
  AppSettings,
  Attachment,
  Message,
  ModelInfo,
  ProviderId,
  ThinkingEffort,
} from '../types/chat';

export interface StreamCallbacks {
  onDelta: (chunk: { content?: string; thinking?: string }) => void;
}

export interface StreamChatParams {
  model: ModelInfo;
  messages: Message[];
  systemPrompt: string;
  thinkingEffort: ThinkingEffort;
  settings: AppSettings;
  activeSourcesSummary?: string[];
  signal: AbortSignal;
  callbacks: StreamCallbacks;
}

function getProviderConfig(settings: AppSettings, provider: ProviderId) {
  return settings.providers[provider] || {
    apiKey: '',
    baseUrl: PROVIDER_META[provider]?.defaultBaseUrl || '',
    planTier: 'BYOK' as const,
    customModels: [],
  };
}

function cleanBaseUrl(url: string | undefined, fallback: string): string {
  const chosen = (url || fallback || '').trim();
  return chosen.replace(/\/+$/, '');
}

async function performFetch(
  targetUrl: string,
  init: { method: 'GET' | 'POST'; headers: Record<string, string>; body?: unknown; signal?: AbortSignal },
  useProxy: boolean
): Promise<Response> {
  if (!useProxy) {
    return fetch(targetUrl, {
      method: init.method,
      headers: init.headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: init.signal,
    });
  }

  return fetch('/api/proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      targetUrl,
      method: init.method,
      headers: init.headers,
      body: init.body,
    }),
    signal: init.signal,
  });
}

async function extractErrorText(response: Response): Promise<string> {
  const statusPrefix = `HTTP ${response.status}`;
  try {
    const raw = await response.text();
    if (!raw) return `${statusPrefix} (${response.statusText || 'Request failed'})`;
    try {
      const parsed = JSON.parse(raw) as {
        error?: string | { message?: string; type?: string };
        message?: string;
      };
      if (typeof parsed.error === 'string') return `${statusPrefix}: ${parsed.error}`;
      if (parsed.error?.message) return `${statusPrefix}: ${parsed.error.message}`;
      if (parsed.message) return `${statusPrefix}: ${parsed.message}`;
    } catch {
      // plain text error
    }
    return `${statusPrefix}: ${raw.slice(0, 350)}`;
  } catch {
    return statusPrefix;
  }
}

async function readSSELines(
  body: ReadableStream<Uint8Array>,
  onEvent: (eventName: string | null, data: string) => void
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let currentEvent: string | null = null;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (line === '') {
          currentEvent = null;
          continue;
        }
        if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim();
          continue;
        }
        if (line.startsWith('data:')) {
          const data = line.slice(5).trimStart();
          onEvent(currentEvent, data);
        }
      }
    }
    if (buffer.startsWith('data:')) {
      onEvent(currentEvent, buffer.slice(5).trimStart());
    }
  } finally {
    reader.releaseLock();
  }
}

function splitDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

function formatMessageTextWithTextAttachments(msg: Message): string {
  const textAttachments = (msg.attachments || []).filter((a) => a.type === 'text' && a.textContent);
  if (textAttachments.length === 0) return msg.content;
  const extra = textAttachments
    .map((att) => `\n\n--- Attached File: ${att.name} ---\n${att.textContent}`)
    .join('');
  return `${msg.content}${extra}`;
}

// Handles inline <think>...</think> tags streamed by models like DeepSeek R1 / Qwen / custom gateways
class ThinkTagSplitter {
  private inThink = false;
  private carry = '';

  push(chunk: string): { content: string; thinking: string } {
    let text = this.carry + chunk;
    this.carry = '';
    let content = '';
    let thinking = '';

    while (text.length > 0) {
      if (!this.inThink) {
        const openIdx = text.indexOf('<think>');
        if (openIdx === -1) {
          // Keep partial "<think" prefix at tail
          const partial = text.lastIndexOf('<');
          if (partial !== -1 && '<think>'.startsWith(text.slice(partial))) {
            content += text.slice(0, partial);
            this.carry = text.slice(partial);
          } else {
            content += text;
          }
          break;
        }
        content += text.slice(0, openIdx);
        text = text.slice(openIdx + 7);
        this.inThink = true;
      } else {
        const closeIdx = text.indexOf('</think>');
        if (closeIdx === -1) {
          const partial = text.lastIndexOf('<');
          if (partial !== -1 && '</think>'.startsWith(text.slice(partial))) {
            thinking += text.slice(0, partial);
            this.carry = text.slice(partial);
          } else {
            thinking += text;
          }
          break;
        }
        thinking += text.slice(0, closeIdx);
        text = text.slice(closeIdx + 8);
        this.inThink = false;
      }
    }

    return { content, thinking };
  }

  flush(): { content: string; thinking: string } {
    const rest = this.carry;
    this.carry = '';
    return this.inThink ? { content: '', thinking: rest } : { content: rest, thinking: '' };
  }
}

async function streamGemini(params: StreamChatParams): Promise<void> {
  const { model, messages, systemPrompt, thinkingEffort, settings, signal, callbacks } = params;
  const cfg = getProviderConfig(settings, 'gemini');
  const apiKey = cfg.apiKey.trim();
  if (!apiKey) {
    throw new Error('Missing Google Gemini API key. Add it in Settings → API Keys.');
  }

  const baseUrl = cleanBaseUrl(cfg.baseUrl, PROVIDER_META.gemini.defaultBaseUrl);
  const modeAction = settings.streamResponses ? 'streamGenerateContent?alt=sse' : 'generateContent';
  const url = `${baseUrl}/models/${encodeURIComponent(model.id)}:${modeAction}&key=${encodeURIComponent(apiKey)}`.replace(
    ':generateContent&',
    ':generateContent?'
  );

  const contents = messages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .filter((m) => m.content.trim().length > 0 || (m.attachments && m.attachments.length > 0))
    .map((m) => {
      const parts: Array<Record<string, unknown>> = [];
      const text = formatMessageTextWithTextAttachments(m);
      if (text) parts.push({ text });
      if (model.supportsVision && m.attachments) {
        for (const att of m.attachments) {
          if (att.type === 'image' && att.dataUrl) {
            const parsed = splitDataUrl(att.dataUrl);
            if (parsed) {
              parts.push({ inlineData: { mimeType: parsed.mimeType, data: parsed.base64 } });
            }
          }
        }
      }
      return {
        role: m.role === 'assistant' ? 'model' : 'user',
        parts,
      };
    });

  const generationConfig: Record<string, unknown> = {
    temperature: settings.temperature,
    maxOutputTokens: settings.maxTokens,
  };

  if (model.supportsThinking && thinkingEffort !== 'off') {
    if (model.id.startsWith('gemini-3')) {
      const levelMap: Record<Exclude<ThinkingEffort, 'off'>, string> = {
        low: 'LOW',
        medium: 'MEDIUM',
        high: 'HIGH',
        max: 'HIGH',
      };
      generationConfig.thinkingConfig = {
        thinkingLevel: levelMap[thinkingEffort],
        includeThoughts: true,
      };
    } else {
      const budgetMap: Record<Exclude<ThinkingEffort, 'off'>, number> = {
        low: 1024,
        medium: 4096,
        high: 12288,
        max: 24576,
      };
      generationConfig.thinkingConfig = {
        thinkingBudget: budgetMap[thinkingEffort],
        includeThoughts: true,
      };
    }
  } else if (model.id.includes('2.5-flash') && thinkingEffort === 'off') {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const body: Record<string, unknown> = {
    contents,
    generationConfig,
  };
  if (systemPrompt.trim()) {
    body.systemInstruction = { parts: [{ text: systemPrompt }] };
  }

  const useProxy = settings.connectionMode === 'vercel-proxy';
  const res = await performFetch(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal,
    },
    useProxy
  );

  if (!res.ok) {
    throw new Error(await extractErrorText(res));
  }

  if (!settings.streamResponses || !res.body) {
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
    };
    const parts = json.candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
      if (!part.text) continue;
      if (part.thought) callbacks.onDelta({ thinking: part.text });
      else callbacks.onDelta({ content: part.text });
    }
    return;
  }

  await readSSELines(res.body, (_event, data) => {
    if (!data || data === '[DONE]') return;
    try {
      const parsed = JSON.parse(data) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
        error?: { message?: string };
      };
      if (parsed.error?.message) throw new Error(parsed.error.message);
      const parts = parsed.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        if (!part.text) continue;
        if (part.thought) callbacks.onDelta({ thinking: part.text });
        else callbacks.onDelta({ content: part.text });
      }
    } catch (e) {
      if (e instanceof Error && !e.message.includes('JSON')) throw e;
    }
  });
}

async function streamAnthropic(params: StreamChatParams): Promise<void> {
  const { model, messages, systemPrompt, thinkingEffort, settings, signal, callbacks } = params;
  const cfg = getProviderConfig(settings, 'anthropic');
  const apiKey = cfg.apiKey.trim();
  if (!apiKey) {
    throw new Error('Missing Anthropic Claude API key. Add it in Settings → API Keys.');
  }

  const baseUrl = cleanBaseUrl(cfg.baseUrl, PROVIDER_META.anthropic.defaultBaseUrl);
  const url = `${baseUrl}/messages`;

  const mappedMessages = messages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .filter((m) => m.content.trim().length > 0 || (m.attachments && m.attachments.length > 0))
    .map((m) => {
      const text = formatMessageTextWithTextAttachments(m);
      const imageAtts = (m.attachments || []).filter((a) => a.type === 'image' && a.dataUrl);
      if (m.role === 'user' && model.supportsVision && imageAtts.length > 0) {
        const contentBlocks: Array<Record<string, unknown>> = [];
        for (const att of imageAtts) {
          const parsed = att.dataUrl ? splitDataUrl(att.dataUrl) : null;
          if (parsed) {
            contentBlocks.push({
              type: 'image',
              source: {
                type: 'base64',
                media_type: parsed.mimeType,
                data: parsed.base64,
              },
            });
          }
        }
        if (text) contentBlocks.push({ type: 'text', text });
        return { role: 'user', content: contentBlocks };
      }
      return { role: m.role, content: text };
    });

  const enableThinking = model.supportsThinking && thinkingEffort !== 'off';
  const budgetMap: Record<Exclude<ThinkingEffort, 'off'>, number> = {
    low: 2048,
    medium: 6144,
    high: 12288,
    max: 20480,
  };

  const budgetTokens = enableThinking ? budgetMap[thinkingEffort as Exclude<ThinkingEffort, 'off'>] : 0;
  const maxTokens = enableThinking
    ? Math.max(settings.maxTokens, budgetTokens + 2048)
    : settings.maxTokens;

  const body: Record<string, unknown> = {
    model: model.id,
    messages: mappedMessages,
    max_tokens: maxTokens,
    stream: settings.streamResponses,
  };

  if (systemPrompt.trim()) {
    body.system = systemPrompt;
  }

  if (enableThinking) {
    body.thinking = { type: 'enabled', budget_tokens: budgetTokens };
  } else {
    body.temperature = settings.temperature;
  }

  const useProxy = settings.connectionMode === 'vercel-proxy';
  const res = await performFetch(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body,
      signal,
    },
    useProxy
  );

  if (!res.ok) {
    throw new Error(await extractErrorText(res));
  }

  if (!settings.streamResponses || !res.body) {
    const json = (await res.json()) as {
      content?: Array<{ type: string; text?: string; thinking?: string }>;
    };
    for (const block of json.content || []) {
      if (block.type === 'thinking' && block.thinking) callbacks.onDelta({ thinking: block.thinking });
      if (block.type === 'text' && block.text) callbacks.onDelta({ content: block.text });
    }
    return;
  }

  await readSSELines(res.body, (_event, data) => {
    if (!data || data === '[DONE]') return;
    try {
      const parsed = JSON.parse(data) as {
        type?: string;
        delta?: { type?: string; text?: string; thinking?: string };
        error?: { message?: string };
      };
      if (parsed.type === 'error' && parsed.error?.message) {
        throw new Error(parsed.error.message);
      }
      if (parsed.type === 'content_block_delta' && parsed.delta) {
        if (parsed.delta.type === 'thinking_delta' && parsed.delta.thinking) {
          callbacks.onDelta({ thinking: parsed.delta.thinking });
        } else if (parsed.delta.type === 'text_delta' && parsed.delta.text) {
          callbacks.onDelta({ content: parsed.delta.text });
        }
      }
    } catch (e) {
      if (e instanceof Error && !e.message.includes('JSON')) throw e;
    }
  });
}

async function streamOpenAICompatible(params: StreamChatParams): Promise<void> {
  const { model, messages, systemPrompt, thinkingEffort, settings, signal, callbacks } = params;
  const provider = model.provider;
  const cfg = getProviderConfig(settings, provider);
  const apiKey = cfg.apiKey.trim();

  if (!apiKey && provider !== 'custom') {
    throw new Error(`Missing ${PROVIDER_META[provider].name} API key. Add it in Settings → API Keys.`);
  }

  const baseUrl = cleanBaseUrl(cfg.baseUrl, PROVIDER_META[provider].defaultBaseUrl);
  if (!baseUrl) {
    throw new Error('Missing Custom Base URL. Configure it in Settings → API Keys → Custom / Neon.');
  }
  const url = `${baseUrl}/chat/completions`;

  const openAiMessages: Array<Record<string, unknown>> = [];
  if (systemPrompt.trim()) {
    openAiMessages.push({ role: 'system', content: systemPrompt });
  }

  for (const m of messages) {
    if (m.role !== 'user' && m.role !== 'assistant') continue;
    const text = formatMessageTextWithTextAttachments(m);
    const imageAtts: Attachment[] = (m.attachments || []).filter((a) => a.type === 'image' && a.dataUrl);
    if (!text && imageAtts.length === 0) continue;

    if (m.role === 'user' && model.supportsVision && imageAtts.length > 0) {
      const parts: Array<Record<string, unknown>> = [];
      if (text) parts.push({ type: 'text', text });
      for (const att of imageAtts) {
        if (att.dataUrl) {
          parts.push({ type: 'image_url', image_url: { url: att.dataUrl } });
        }
      }
      openAiMessages.push({ role: 'user', content: parts });
    } else {
      openAiMessages.push({ role: m.role, content: text });
    }
  }

  const isOpenAIReasoning = provider === 'openai' && /^(o1|o3|o4|gpt-5)/i.test(model.id);

  const body: Record<string, unknown> = {
    model: model.id,
    messages: openAiMessages,
    stream: settings.streamResponses,
  };

  if (isOpenAIReasoning) {
    body.max_completion_tokens = settings.maxTokens;
    if (thinkingEffort !== 'off') {
      body.reasoning_effort = thinkingEffort === 'max' ? 'high' : thinkingEffort;
    }
  } else {
    body.max_tokens = settings.maxTokens;
    body.temperature = settings.temperature;
    if (provider === 'openrouter' && model.supportsThinking && thinkingEffort !== 'off') {
      body.reasoning = {
        effort: thinkingEffort === 'max' ? 'high' : thinkingEffort,
      };
    }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = typeof window !== 'undefined' ? window.location.origin : 'https://vercel.app';
    headers['X-Title'] = 'NexusAI';
  }

  const useProxy = settings.connectionMode === 'vercel-proxy';
  const res = await performFetch(
    url,
    {
      method: 'POST',
      headers,
      body,
      signal,
    },
    useProxy
  );

  if (!res.ok) {
    throw new Error(await extractErrorText(res));
  }

  const splitter = new ThinkTagSplitter();

  if (!settings.streamResponses || !res.body) {
    const json = (await res.json()) as {
      choices?: Array<{
        message?: { content?: string; reasoning_content?: string; reasoning?: string };
      }>;
    };
    const msg = json.choices?.[0]?.message;
    if (msg?.reasoning_content || msg?.reasoning) {
      callbacks.onDelta({ thinking: msg.reasoning_content || msg.reasoning });
    }
    if (msg?.content) {
      const split = splitter.push(msg.content);
      const rest = splitter.flush();
      const thinking = split.thinking + rest.thinking;
      const content = split.content + rest.content;
      if (thinking || content) callbacks.onDelta({ thinking, content });
    }
    return;
  }

  await readSSELines(res.body, (_event, data) => {
    if (!data || data === '[DONE]') return;
    try {
      const parsed = JSON.parse(data) as {
        choices?: Array<{
          delta?: { content?: string; reasoning_content?: string; reasoning?: string };
        }>;
        error?: { message?: string };
      };
      if (parsed.error?.message) throw new Error(parsed.error.message);
      const delta = parsed.choices?.[0]?.delta;
      if (!delta) return;

      const directThinking = delta.reasoning_content || delta.reasoning;
      if (directThinking) {
        callbacks.onDelta({ thinking: directThinking });
      }
      if (delta.content) {
        const split = splitter.push(delta.content);
        if (split.thinking || split.content) {
          callbacks.onDelta({
            thinking: split.thinking || undefined,
            content: split.content || undefined,
          });
        }
      }
    } catch (e) {
      if (e instanceof Error && !e.message.includes('JSON')) throw e;
    }
  });

  const tail = splitter.flush();
  if (tail.thinking || tail.content) {
    callbacks.onDelta({
      thinking: tail.thinking || undefined,
      content: tail.content || undefined,
    });
  }
}

async function streamDemo(params: StreamChatParams): Promise<void> {
  const { messages, thinkingEffort, activeSourcesSummary, signal, callbacks } = params;
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content || 'Hello';

  const sleep = (ms: number) =>
    new Promise<void>((resolve, reject) => {
      if (signal.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      const timer = setTimeout(resolve, ms);
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        },
        { once: true }
      );
    });

  if (thinkingEffort !== 'off') {
    const thoughtSteps = [
      `Analyzing request (${thinkingEffort} effort): "${lastUser.slice(0, 72)}"\n`,
      activeSourcesSummary && activeSourcesSummary.length > 0
        ? `Cross-referencing ${activeSourcesSummary.length} active Knowledge Base source(s): ${activeSourcesSummary.join(', ')}.\n`
        : 'No external Knowledge Base sources active; answering from built-in demo assistant.\n',
      'Formatting clean Markdown with syntax-highlighted code and LaTeX preview.\n',
    ];
    for (const chunk of thoughtSteps) {
      await sleep(160);
      callbacks.onDelta({ thinking: chunk });
    }
  }

  const sourcesNote =
    activeSourcesSummary && activeSourcesSummary.length > 0
      ? `\n\n### Grounded Sources Detected\nYou currently have **${activeSourcesSummary.length}** active source(s) enabled in the Knowledge Base drawer:\n${activeSourcesSummary
          .map((s) => `- **${s}**`)
          .join('\n')}\n\nWhen you plug in a real **Gemini**, **ChatGPT**, **Claude**, or **OpenRouter** API key in **Settings → API Keys**, the full text of those sources is injected automatically into the prompt.`
      : '';

  const reply = `### Nexus Demo Mode Response

You asked: *"${lastUser.slice(0, 140).replace(/\n/g, ' ')}"*

Everything you're seeing—streaming Markdown, collapsible thinking traces, the **Sources / Knowledge Base** drawer, **Projects**, **Plugins**, and the **Interrupt** button—is running locally in your browser with **zero forced sign-in**.${sourcesNote}

#### Quick BYOK Setup (Bring Your Own Key)
1. Click **Settings** at the bottom of the sidebar.
2. Open **API Keys (BYOK)** and paste a key from **Google Gemini** (free tier available at AI Studio), **OpenAI**, **Anthropic Claude**, **OpenRouter**, or a **Custom / Neon** endpoint.
3. If your iPad network blocks direct AI API domains, switch **Connection Mode** to **Vercel Same-Origin Proxy** once deployed.

\`\`\`typescript
// Example: BYOK streaming works inside Google Sites iframes
const answer = await streamMultiModel({
  providers: ['gemini', 'openai', 'anthropic', 'openrouter', 'custom'],
  thinkingEffort: '${thinkingEffort}',
  storage: 'iframe-safe-localStorage',
});
\`\`\`

Math rendering also works cleanly: $\\text{Context Window} = \\sum_{i=1}^{n} \\text{Tokens}(\\text{Source}_i)$.`;

  const tokens = reply.split(/(\s+)/);
  for (let i = 0; i < tokens.length; i += 2) {
    await sleep(22);
    const piece = tokens.slice(i, i + 2).join('');
    callbacks.onDelta({ content: piece });
  }
}

export async function streamChatResponse(params: StreamChatParams): Promise<void> {
  const { provider } = params.model;
  if (provider === 'demo') return streamDemo(params);
  if (provider === 'gemini') return streamGemini(params);
  if (provider === 'anthropic') return streamAnthropic(params);
  return streamOpenAICompatible(params);
}

export async function testProviderConnection(
  provider: ProviderId,
  apiKey: string,
  baseUrl: string | undefined,
  connectionMode: 'direct' | 'vercel-proxy'
): Promise<{ ok: boolean; message: string; discoveredModels?: string[] }> {
  if (provider === 'demo') {
    return { ok: true, message: 'Built-in Demo Engine ready.' };
  }

  const trimmedKey = apiKey.trim();
  if (!trimmedKey && provider !== 'custom') {
    return { ok: false, message: 'Please enter an API key first.' };
  }

  const resolvedBase = cleanBaseUrl(baseUrl, PROVIDER_META[provider].defaultBaseUrl);
  if (!resolvedBase) {
    return { ok: false, message: 'Please enter a valid Base URL.' };
  }

  const useProxy = connectionMode === 'vercel-proxy';

  try {
    if (provider === 'gemini') {
      const url = `${resolvedBase}/models?key=${encodeURIComponent(trimmedKey)}`;
      const res = await performFetch(
        url,
        { method: 'GET', headers: { 'Content-Type': 'application/json' } },
        useProxy
      );
      if (!res.ok) return { ok: false, message: await extractErrorText(res) };
      const data = (await res.json()) as { models?: Array<{ name: string; supportedGenerationMethods?: string[] }> };
      const ids = (data.models || [])
        .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
        .map((m) => m.name.replace(/^models\//, ''));
      return {
        ok: true,
        message: `Connected! Found ${ids.length} Gemini model(s).`,
        discoveredModels: ids.slice(0, 40),
      };
    }

    if (provider === 'anthropic') {
      const url = `${resolvedBase}/models`;
      const res = await performFetch(
        url,
        {
          method: 'GET',
          headers: {
            'x-api-key': trimmedKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true',
          },
        },
        useProxy
      );
      if (!res.ok) return { ok: false, message: await extractErrorText(res) };
      const data = (await res.json()) as { data?: Array<{ id: string }> };
      const ids = (data.data || []).map((m) => m.id);
      return {
        ok: true,
        message: `Connected! Found ${ids.length} Claude model(s).`,
        discoveredModels: ids.slice(0, 40),
      };
    }

    // OpenAI-compatible /models endpoint
    const url = `${resolvedBase}/models`;
    const headers: Record<string, string> = {};
    if (trimmedKey) headers.Authorization = `Bearer ${trimmedKey}`;
    const res = await performFetch(url, { method: 'GET', headers }, useProxy);
    if (!res.ok) return { ok: false, message: await extractErrorText(res) };
    const data = (await res.json()) as { data?: Array<{ id: string }> };
    const ids = (data.data || []).map((m) => m.id);
    return {
      ok: true,
      message: `Connected! Found ${ids.length} model(s).`,
      discoveredModels: ids.slice(0, 60),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return {
      ok: false,
      message: `${msg}. If CORS or your iPad network blocks direct requests, try toggling Connection Mode to "Vercel Proxy".`,
    };
  }
}
