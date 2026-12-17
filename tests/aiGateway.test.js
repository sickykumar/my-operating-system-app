import { describe, it, expect, vi, afterEach } from 'vitest';
import aiGateway from '../electron/aiGateway.js';

describe('aiGateway multi-API failover', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('masks API keys safely', () => {
    expect(aiGateway.maskKey('')).toBe('');
    expect(aiGateway.maskKey('short')).toBe('••••••••');
    expect(aiGateway.maskKey('AIzaSy1234567890abcd')).toBe('AIza••••abcd');
  });

  it('automatically fails over to the next API when the first returns 429 quota exceeded', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({ error: { message: 'Quota exceeded' } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { content: 'Hello from Backup Gateway!' } }],
        }),
      });

    vi.stubGlobal('fetch', fetchMock);

    const profiles = [
      {
        id: 'p1',
        name: 'Gemini Key 1',
        type: 'gemini',
        baseUrl: 'https://generativelanguage.googleapis.com',
        model: 'gemini-2.5-flash',
        apiKey: 'AIzaTest1',
        enabled: true,
      },
      {
        id: 'p2',
        name: 'FreeLLM Gateway',
        type: 'openai-compatible',
        baseUrl: 'https://apifreellm.com/api/v1/chat/completions',
        model: 'apifreellm',
        apiKey: '',
        enabled: true,
      },
    ];

    const res = await aiGateway.chatWithFailover(profiles, [{ role: 'user', content: 'Hi' }]);
    expect(res.reply).toBe('Hello from Backup Gateway!');
    expect(res.usedProfileName).toBe('FreeLLM Gateway');
    expect(res.failoverLog.length).toBe(1);
    expect(res.failoverLog[0]).toContain('429');
  });
});
