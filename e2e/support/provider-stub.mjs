// Local OpenAI-compatible provider stub for the Phase 3 Playwright flows (WireMock-equivalent
// deterministic boundary). Start with: node e2e/support/provider-stub.mjs
// Then run the API with YIPPILO_PROVIDERS_ALLOW_LOOPBACK_ENDPOINTS=true and point
// E2E_STUB_PROVIDER_URL at http://127.0.0.1:9999/v1.
import { createServer } from 'node:http';

const port = Number(process.env.PROVIDER_STUB_PORT ?? 9999);
// 127.0.0.1 keeps the e2e stub loopback-only; set PROVIDER_STUB_HOST=0.0.0.0 to reach it from
// Docker containers (host.docker.internal) during local social-connect testing.
const host = process.env.PROVIDER_STUB_HOST ?? '127.0.0.1';

// 1x1 PNG used by the /v1/images/generations stub (deterministic media generation E2E).
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function contentFor(prompt) {
  const stamp = Date.now().toString(36);
  if (prompt.includes('[YOUTUBE]')) {
    return [
      '[YOUTUBE]',
      `title: E2E title ${stamp}`,
      'description: E2E description for the script.',
      'tags: e2e, tech',
      '[FACEBOOK]',
      'title: E2E Facebook title',
      'description: Facebook description.',
      '[INSTAGRAM]',
      'caption: E2E Instagram caption',
      'hashtags: #e2e #tech',
    ].join('\n');
  }
  if (prompt.includes('Rewrite the script below')) {
    return [
      '[HOOK]',
      'Rewritten hook: the hidden line item nobody mentions.',
      '',
      '[SCENE 1]',
      'Rewritten scene narration with sharper pacing.',
      '',
      '[CTA]',
      'Follow for the next brief.',
    ].join('\n');
  }
  if (prompt.includes('alternative opening hook')) {
    return 'A sharper hook nobody expects.';
  }
  if (prompt.includes('TITLE | ANGLE | SCORE')) {
    return [
      `E2E Topic ${stamp} alpha | Data story | 88`,
      `E2E Topic ${stamp} beta | Contrarian | 74`,
      `E2E Topic ${stamp} gamma | Actionable | 91`,
    ].join('\n');
  }
  if (prompt.includes('Begin the response with [HOOK]')) {
    return [
      '[HOOK]',
      'E2E hook line for the script.',
      '',
      '[SCENE 1]',
      'Here is the part everyone skips. The real cost hides in the extras.',
      '',
      '[SCENE 2]',
      'Three signals to watch before you commit.',
      '',
      '[CTA]',
      'Follow for the next brief — same time tomorrow.',
    ].join('\n');
  }
  return 'Stub answer';
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`);
  // ---- Phase 7 social stub: Google OAuth consent/token + YouTube channel/upload/statistics ----
  if (request.method === 'GET' && url.pathname === '/google-auth/o/oauth2/v2/auth') {
    const redirectUri = url.searchParams.get('redirect_uri') ?? 'http://localhost:8080/api/v1/social/youtube/callback';
    const state = url.searchParams.get('state') ?? '';
    const target = `${redirectUri}?code=e2e-code&state=${encodeURIComponent(state)}`;
    response.writeHead(302, { Location: target });
    response.end();
    return;
  }
  if (request.method === 'POST' && url.pathname === '/google-token/token') {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(
      JSON.stringify({
        access_token: 'ya29.e2e-access-token',
        refresh_token: '1//e2e-refresh-token',
        expires_in: 3600,
        scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',
        token_type: 'Bearer',
      }),
    );
    return;
  }
  if (request.method === 'GET' && url.pathname === '/google-api/youtube/v3/channels') {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(
      JSON.stringify({
        items: [{ id: 'UC-e2e-123', snippet: { title: 'E2E Creator Channel' } }],
      }),
    );
    return;
  }
  if (request.method === 'POST' && url.pathname === '/google-api/upload/youtube/v3/videos') {
    response.writeHead(200, { Location: `http://127.0.0.1:${port}/yt-upload/session-1` });
    response.end();
    return;
  }
  if (request.method === 'PUT' && url.pathname.startsWith('/yt-upload/')) {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ id: 'yt-video-e2e' }));
    return;
  }
  if (request.method === 'GET' && url.pathname === '/google-api/youtube/v3/videos') {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(
      JSON.stringify({
        items: [
          {
            id: 'yt-video-e2e',
            statistics: { viewCount: '42', likeCount: '5', commentCount: '1' },
          },
        ],
      }),
    );
    return;
  }
  if (request.method === 'GET' && request.url?.startsWith('/v1/models')) {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(
      JSON.stringify({
        object: 'list',
        data: [
          { id: 'gpt-4o-mini', object: 'model' },
          { id: 'dall-e-3', object: 'model' },
        ],
      }),
    );
    return;
  }
  if (request.method === 'POST' && request.url?.startsWith('/v1/images/generations')) {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(
      JSON.stringify({
        created: Math.floor(Date.now() / 1000),
        data: [{ b64_json: PNG_BASE64 }],
      }),
    );
    return;
  }
  if (request.method === 'POST' && request.url?.startsWith('/v1/chat/completions')) {
    let raw = '';
    for await (const chunk of request) {
      raw += chunk;
    }
    let prompt = raw;
    try {
      const parsed = JSON.parse(raw);
      prompt = (parsed.messages ?? [])
        .map((message) => `${message.role}: ${message.content}`)
        .join('\n');
    } catch {
      // Keep the raw body as the prompt when it is not JSON.
    }
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(
      JSON.stringify({
        id: 'chatcmpl-stub',
        choices: [{ index: 0, message: { role: 'assistant', content: contentFor(prompt) } }],
        usage: { prompt_tokens: 30, completion_tokens: 20 },
      }),
    );
    return;
  }
  response.writeHead(200, { 'Content-Type': 'application/json' });
  response.end('{}');
});

server.listen(port, host, () => {
  console.log(`Provider stub listening on http://${host}:${port}/v1`);
});
