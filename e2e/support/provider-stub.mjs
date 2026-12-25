// Local OpenAI-compatible provider stub for the Phase 3 Playwright flows (WireMock-equivalent
// deterministic boundary). Start with: node e2e/support/provider-stub.mjs
// Then run the API with YIPPILO_PROVIDERS_ALLOW_LOOPBACK_ENDPOINTS=true and point
// E2E_STUB_PROVIDER_URL at http://127.0.0.1:9999/v1.
import { createServer } from 'node:http';

const port = Number(process.env.PROVIDER_STUB_PORT ?? 9999);

const server = createServer((request, response) => {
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
  if (request.method === 'POST' && request.url?.startsWith('/v1/chat/completions')) {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(
      JSON.stringify({
        id: 'chatcmpl-stub',
        choices: [{ message: { role: 'assistant', content: 'Stub answer' } }],
        usage: { prompt_tokens: 10, completion_tokens: 4 },
      }),
    );
    return;
  }
  response.writeHead(200, { 'Content-Type': 'application/json' });
  response.end('{}');
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Provider stub listening on http://127.0.0.1:${port}/v1`);
});
