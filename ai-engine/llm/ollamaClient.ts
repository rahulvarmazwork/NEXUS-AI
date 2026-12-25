export const AI_PROVIDER = (process.env.AI_PROVIDER || 'ollama').toLowerCase();
export const ALLOW_PAID_CLOUD_AI = process.env.ALLOW_PAID_CLOUD_AI === 'true';
export const OLLAMA_BASE_URL = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
export const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.2:3b';

export function parseJsonResponse(raw: string | undefined): unknown {
  const cleaned = (raw || '').trim();
  if (!cleaned) {
    throw new Error('Empty JSON output.');
  }
  const unfenced = cleaned
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(unfenced);
}

export async function checkOllamaReachable(): Promise<boolean> {
  if (AI_PROVIDER !== 'ollama') return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 800);
    const resp = await fetch(`${OLLAMA_BASE_URL}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);
    return resp.ok;
  } catch {
    return false;
  }
}

export async function callOllama(params: {
  system: string;
  prompt: string;
  expectJson?: boolean;
}): Promise<string | null> {
  if (AI_PROVIDER !== 'ollama') return null;
  try {
    const reachable = await checkOllamaReachable();
    if (!reachable) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    const resp = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        system: params.system,
        prompt: params.prompt,
        stream: false,
        format: params.expectJson ? 'json' : undefined,
      }),
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const json = (await resp.json()) as { response?: string };
    return json.response?.trim() || null;
  } catch {
    return null;
  }
}

export function getProviderMeta(usedOllama: boolean) {
  return {
    provider: usedOllama ? `ollama (${OLLAMA_MODEL})` : 'local-deterministic-fallback',
    model: usedOllama ? OLLAMA_MODEL : 'local-rule-engine-v1',
    zero_cost: true,
    paid_cloud_ai_blocked: !ALLOW_PAID_CLOUD_AI,
    note: usedOllama
      ? 'Generated locally via Ollama (₹0 API cost).'
      : 'Local Ollama server not detected at OLLAMA_BASE_URL — executed deterministic local extraction/analysis at ₹0 (no paid API called).',
  };
}
