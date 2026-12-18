export const config = {
  runtime: 'edge',
};

const ALLOWED_FORWARD_HEADERS = new Set([
  'authorization',
  'content-type',
  'x-api-key',
  'x-goog-api-key',
  'anthropic-version',
  'anthropic-dangerous-direct-browser-access',
  'http-referer',
  'x-title',
  'accept',
]);

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === '[::1]' ||
    lower.startsWith('[fe80:') ||
    lower.startsWith('[fc') ||
    lower.startsWith('[fd')
  ) {
    return true;
  }

  // Block raw private/loopback IPv4 ranges to prevent SSRF
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }

  return false;
}

function corsHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    ...extra,
  };
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: corsHeaders({ 'Content-Type': 'application/json' }),
    });
  }

  try {
    const payload = (await req.json()) as {
      targetUrl?: string;
      method?: string;
      headers?: Record<string, string>;
      body?: unknown;
    };

    if (!payload?.targetUrl) {
      return new Response(JSON.stringify({ error: 'Missing targetUrl' }), {
        status: 400,
        headers: corsHeaders({ 'Content-Type': 'application/json' }),
      });
    }

    let parsed: URL;
    try {
      parsed = new URL(payload.targetUrl);
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid targetUrl' }), {
        status: 400,
        headers: corsHeaders({ 'Content-Type': 'application/json' }),
      });
    }

    if (parsed.protocol !== 'https:' || isBlockedHost(parsed.hostname)) {
      return new Response(JSON.stringify({ error: 'Target URL is not permitted' }), {
        status: 403,
        headers: corsHeaders({ 'Content-Type': 'application/json' }),
      });
    }

    const method = (payload.method || 'POST').toUpperCase();
    if (method !== 'GET' && method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Unsupported method' }), {
        status: 400,
        headers: corsHeaders({ 'Content-Type': 'application/json' }),
      });
    }

    const forwardHeaders: Record<string, string> = {};
    if (payload.headers && typeof payload.headers === 'object') {
      for (const [key, value] of Object.entries(payload.headers)) {
        if (ALLOWED_FORWARD_HEADERS.has(key.toLowerCase()) && typeof value === 'string') {
          forwardHeaders[key] = value;
        }
      }
    }

    const upstream = await fetch(parsed.toString(), {
      method,
      headers: forwardHeaders,
      body:
        method === 'GET' || payload.body === undefined
          ? undefined
          : typeof payload.body === 'string'
            ? payload.body
            : JSON.stringify(payload.body),
    });

    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';

    return new Response(upstream.body, {
      status: upstream.status,
      headers: corsHeaders({
        'Content-Type': contentType,
        'Cache-Control': 'no-cache, no-transform',
      }),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Proxy request failed';
    return new Response(JSON.stringify({ error: message }), {
      status: 502,
      headers: corsHeaders({ 'Content-Type': 'application/json' }),
    });
  }
}
