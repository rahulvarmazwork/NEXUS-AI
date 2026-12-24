const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';

const SAFE_API_BASE =
  /^https?:\/\//i.test(RAW_API_BASE) ? RAW_API_BASE.replace(/\/+$/, '') : '';

export function apiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return SAFE_API_BASE ? `${SAFE_API_BASE}${cleanPath}` : cleanPath;
}

export async function postJsonWithFallback<T>(
  path: string,
  body: unknown,
  fallbackFn: () => T
): Promise<{ ok: true; data: T; demoFallback: boolean } | { ok: false; error: string }> {
  try {
    const resp = await fetch(apiUrl(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const rawText = await resp.text();
    const contentType = resp.headers.get('content-type') || '';

    // Static hosting (e.g., Netlify Free SPA fallback) returns HTML index.html or 404/405
    if (
      resp.status === 404 ||
      resp.status === 405 ||
      contentType.includes('text/html') ||
      rawText.trimStart().startsWith('<')
    ) {
      return { ok: true, data: fallbackFn(), demoFallback: true };
    }

    let parsed: T & { error?: string };
    try {
      parsed = JSON.parse(rawText) as T & { error?: string };
    } catch {
      return { ok: true, data: fallbackFn(), demoFallback: true };
    }

    if (!resp.ok) {
      return {
        ok: false,
        error: parsed?.error || `Request failed (HTTP ${resp.status}).`,
      };
    }

    return { ok: true, data: parsed, demoFallback: false };
  } catch {
    // Offline / unreachable backend -> static deterministic demo mode
    return { ok: true, data: fallbackFn(), demoFallback: true };
  }
}
