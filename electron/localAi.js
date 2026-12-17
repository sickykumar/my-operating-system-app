function assertLocalhostUrl(rawUrl) {
  let url;
  try {
    url = new URL(String(rawUrl || 'http://127.0.0.1:11434').trim());
  } catch {
    throw new Error('Invalid Local AI server URL.');
  }
  const host = url.hostname.toLowerCase();
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw new Error('For 100% offline privacy, Local AI only connects to localhost / 127.0.0.1.');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Only HTTP/HTTPS local endpoints are allowed.');
  }
  return url.origin;
}

async function listLocalModels({ provider = 'ollama', baseUrl = 'http://127.0.0.1:11434' }) {
  const origin = assertLocalhostUrl(baseUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const endpoint = provider === 'lmstudio' ? `${origin}/v1/models` : `${origin}/api/tags`;
    const res = await fetch(endpoint, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (provider === 'lmstudio') {
      const models = Array.isArray(data?.data) ? data.data.map((m) => m.id).filter(Boolean) : [];
      return { connected: true, models };
    }
    const models = Array.isArray(data?.models) ? data.models.map((m) => m.name).filter(Boolean) : [];
    return { connected: true, models };
  } catch (err) {
    return {
      connected: false,
      models: [],
      error: err?.name === 'AbortError' ? 'Connection timed out' : err?.message || 'Server not running',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function chatWithLocalAi({ provider = 'ollama', baseUrl = 'http://127.0.0.1:11434', model, messages }) {
  const origin = assertLocalhostUrl(baseUrl);
  if (!model) throw new Error('Select or enter a local model name first.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120_000);

  try {
    if (provider === 'lmstudio') {
      const res = await fetch(`${origin}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages, temperature: 0.4 }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`LM Studio error (HTTP ${res.status})`);
      const data = await res.json();
      return data?.choices?.[0]?.message?.content || '';
    }

    const res = await fetch(`${origin}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, stream: false }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Ollama error (HTTP ${res.status})`);
    const data = await res.json();
    return data?.message?.content || '';
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  listLocalModels,
  chatWithLocalAi,
};
