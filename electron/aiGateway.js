const { safeStorage } = require('electron');

function normalizeHttpUrl(rawUrl) {
  let url;
  try {
    url = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('Invalid API base URL.');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Only HTTP and HTTPS API URLs are allowed.');
  }
  return url.toString().replace(/\/+$/, '');
}

function buildOpenAiChatEndpoint(baseUrl) {
  const clean = normalizeHttpUrl(baseUrl);
  if (/\/chat\/completions$/i.test(clean)) return clean;
  if (/\/v\d+$/i.test(clean)) return `${clean}/chat/completions`;
  return `${clean}/v1/chat/completions`;
}

function buildGeminiEndpoint(baseUrl, model, apiKey) {
  const clean = normalizeHttpUrl(baseUrl || 'https://generativelanguage.googleapis.com');
  const cleanModel = encodeURIComponent(String(model || 'gemini-2.5-flash').trim());
  const keyParam = encodeURIComponent(String(apiKey || '').trim());
  if (/\/models\/.+:generateContent/i.test(clean)) {
    return `${clean}${clean.includes('?') ? '&' : '?'}key=${keyParam}`;
  }
  if (/\/v1beta$/i.test(clean) || /\/v1$/i.test(clean)) {
    return `${clean}/models/${cleanModel}:generateContent?key=${keyParam}`;
  }
  return `${clean}/v1beta/models/${cleanModel}:generateContent?key=${keyParam}`;
}

function encryptProfiles(profiles) {
  const json = JSON.stringify(profiles || []);
  if (safeStorage.isEncryptionAvailable()) {
    return `ENC:${safeStorage.encryptString(json).toString('base64')}`;
  }
  return `RAW:${json}`;
}

function decryptProfiles(stored) {
  if (!stored) return [];
  try {
    if (stored.startsWith('ENC:')) {
      if (!safeStorage.isEncryptionAvailable()) return [];
      const buf = Buffer.from(stored.slice(4), 'base64');
      return JSON.parse(safeStorage.decryptString(buf));
    }
    if (stored.startsWith('RAW:')) {
      return JSON.parse(stored.slice(4));
    }
    return JSON.parse(stored);
  } catch {
    return [];
  }
}

function maskKey(key) {
  const str = String(key || '').trim();
  if (!str) return '';
  if (str.length <= 8) return '••••••••';
  return `${str.slice(0, 4)}••••${str.slice(-4)}`;
}

async function callSingleProfile(profile, messages) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60_000);

  try {
    if (profile.type === 'gemini') {
      const endpoint = buildGeminiEndpoint(profile.baseUrl, profile.model, profile.apiKey);
      const systemMsgs = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
      const contents = messages
        .filter((m) => m.role !== 'system')
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: String(m.content || '') }],
        }));

      const body = {
        contents: contents.length > 0 ? contents : [{ role: 'user', parts: [{ text: 'Hello' }] }],
      };
      if (systemMsgs) {
        body.systemInstruction = { parts: [{ text: systemMsgs }] };
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.error?.message || `HTTP ${res.status}`;
        throw new Error(`HTTP ${res.status}: ${msg}`);
      }
      const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
      if (!text) throw new Error('Empty response from Gemini');
      return text;
    }

    // OpenAI-compatible (FreeLLM Gateway, OpenRouter, Groq, OpenAI, Custom URLs)
    const endpoint = buildOpenAiChatEndpoint(profile.baseUrl);
    const headers = { 'Content-Type': 'application/json' };
    if (profile.apiKey && String(profile.apiKey).trim()) {
      headers.Authorization = `Bearer ${String(profile.apiKey).trim()}`;
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: profile.model || 'gpt-4o-mini',
        messages: messages.map((m) => ({ role: m.role, content: String(m.content || '') })),
        temperature: 0.4,
      }),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || data?.message || `HTTP ${res.status}`;
      throw new Error(`HTTP ${res.status}: ${msg}`);
    }

    const text =
      data?.choices?.[0]?.message?.content ||
      data?.message?.content ||
      data?.response ||
      data?.output_text ||
      '';
    if (!text) throw new Error('Empty response from API gateway');
    return text;
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Request timed out');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function chatWithFailover(profiles, messages) {
  const active = (profiles || []).filter((p) => p.enabled !== false);
  if (active.length === 0) {
    throw new Error('No enabled AI APIs found. Add at least one API key or gateway URL in Manage APIs.');
  }

  const failoverLog = [];
  for (const profile of active) {
    try {
      const reply = await callSingleProfile(profile, messages);
      return {
        reply,
        usedProfileId: profile.id,
        usedProfileName: profile.name,
        usedModel: profile.model,
        failoverLog,
      };
    } catch (err) {
      failoverLog.push(`${profile.name}: ${err?.message || 'Failed'}`);
    }
  }

  throw new Error(`All enabled APIs failed:\n${failoverLog.join('\n')}`);
}

async function testProfile(profile) {
  try {
    const reply = await callSingleProfile(profile, [{ role: 'user', content: 'Reply with OK' }]);
    return {
      ok: true,
      message: `Connected! Response: ${String(reply).slice(0, 60)}`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err?.message || 'Connection failed',
    };
  }
}

async function fetchModels(profile) {
  const clean = normalizeHttpUrl(profile?.baseUrl || 'http://127.0.0.1:31415');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    if (profile?.type === 'gemini') {
      const key = encodeURIComponent(String(profile?.apiKey || '').trim());
      const res = await fetch(`${clean}/v1beta/models?key=${key}`, { signal: controller.signal });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
      const models = (data?.models || [])
        .map((m) => String(m.name || '').replace(/^models\//, ''))
        .filter(Boolean);
      return { ok: true, models };
    }

    const modelsUrl = /\/v\d+$/i.test(clean)
      ? `${clean}/models`
      : /\/chat\/completions$/i.test(clean)
        ? clean.replace(/\/chat\/completions$/i, '/models')
        : `${clean}/v1/models`;

    const headers = {};
    if (profile?.apiKey && String(profile.apiKey).trim()) {
      headers.Authorization = `Bearer ${String(profile.apiKey).trim()}`;
    }
    const res = await fetch(modelsUrl, { headers, signal: controller.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
    const models = (data?.data || data?.models || [])
      .map((m) => (typeof m === 'string' ? m : m?.id || m?.name))
      .filter(Boolean);
    return { ok: true, models };
  } catch (err) {
    return { ok: false, models: [], error: err?.message || 'Unable to fetch models' };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  encryptProfiles,
  decryptProfiles,
  maskKey,
  chatWithFailover,
  testProfile,
  fetchModels,
};
