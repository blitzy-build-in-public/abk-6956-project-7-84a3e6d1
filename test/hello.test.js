import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, request } from 'node:http';

import { handleRequest } from '../src/handler.js';

// The suite mounts the same handler production mounts, but on its own server.
// Port 0 hands the socket to the OS, so a tutorial server already running on
// 3000 cannot collide with the run.
let server;
let baseUrl;

// A response that never arrives would leave the runner waiting on an open
// socket, so every request is bounded and every case fails instead of hanging.
const REQUEST_TIMEOUT_MS = 4000;
const TEST_TIMEOUT_MS = 5000;

before(async () => {
  server = createServer(handleRequest);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
}, { timeout: TEST_TIMEOUT_MS });

after(() => {
  server.close();
});

/**
 * Sends a request whose target `fetch` refuses to build, and resolves with the
 * status, the contracted headers and the body the server answered.
 * @param {string} path - the request target to send verbatim
 * @returns {Promise<{status: number, contentType: string, contentLength: string, body: string}>}
 */
function sendRequestTarget(path) {
  return new Promise((resolve, reject) => {
    const clientRequest = request(
      { host: '127.0.0.1', port: server.address().port, path, method: 'GET' },
      (response) => {
        const chunks = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () => {
          resolve({
            status: response.statusCode,
            contentType: response.headers['content-type'],
            contentLength: response.headers['content-length'],
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    clientRequest.setTimeout(REQUEST_TIMEOUT_MS, () => {
      clientRequest.destroy(new Error(`no response for ${path} within ${REQUEST_TIMEOUT_MS} ms`));
    });
    clientRequest.on('error', reject);
    clientRequest.end();
  });
}

test('GET /hello returns 200 with the exact body', { timeout: TEST_TIMEOUT_MS }, async () => {
  const res = await fetch(`${baseUrl}/hello`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(res.headers.get('content-length'), '11');
  const body = await res.text();
  assert.equal(body, 'Hello world');
});

test('GET /hello ignores a query string', { timeout: TEST_TIMEOUT_MS }, async () => {
  const res = await fetch(`${baseUrl}/hello?name=world`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.equal(body, 'Hello world');
});

test('GET /hello/ is rejected', { timeout: TEST_TIMEOUT_MS }, async () => {
  const res = await fetch(`${baseUrl}/hello/`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  assert.equal(res.status, 404);
  assert.equal(res.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(res.headers.get('content-length'), '9');
  const body = await res.text();
  assert.equal(body, 'Not Found');
});

test('GET /Hello is rejected because matching is case sensitive', { timeout: TEST_TIMEOUT_MS }, async () => {
  const res = await fetch(`${baseUrl}/Hello`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  assert.equal(res.status, 404);
  assert.equal(res.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(res.headers.get('content-length'), '9');
  const body = await res.text();
  assert.equal(body, 'Not Found');
});

test('GET / is rejected', { timeout: TEST_TIMEOUT_MS }, async () => {
  const res = await fetch(`${baseUrl}/`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  assert.equal(res.status, 404);
  assert.equal(res.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(res.headers.get('content-length'), '9');
  const body = await res.text();
  assert.equal(body, 'Not Found');
});

test('POST /hello is rejected', { timeout: TEST_TIMEOUT_MS }, async () => {
  const res = await fetch(`${baseUrl}/hello`, { method: 'POST', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  assert.equal(res.status, 404);
  assert.equal(res.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(res.headers.get('content-length'), '9');
  const body = await res.text();
  assert.equal(body, 'Not Found');
});

test('HEAD /hello is rejected with an empty body', { timeout: TEST_TIMEOUT_MS }, async () => {
  const res = await fetch(`${baseUrl}/hello`, { method: 'HEAD', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  // The route is GET-only, so HEAD takes the 404 branch and is answered with
  // the same content type. Node then suppresses the body of a HEAD response and
  // sends no Content-Length, so the length is deliberately not asserted.
  assert.equal(res.status, 404);
  assert.equal(res.headers.get('content-type'), 'text/plain; charset=utf-8');
  const body = await res.text();
  assert.equal(body, '');
});

test('malformed request targets are answered without stopping the server', { timeout: TEST_TIMEOUT_MS }, async () => {
  const doubleSlash = await fetch(`${baseUrl}//`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  assert.equal(doubleSlash.status, 404);
  assert.equal(doubleSlash.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(doubleSlash.headers.get('content-length'), '9');
  assert.equal(await doubleSlash.text(), 'Not Found');

  // fetch parses its argument as a URL and rejects 'http://' and 'http://['
  // client-side, so they reach the server only through node:http.
  const httpTarget = await sendRequestTarget('http://');
  assert.equal(httpTarget.status, 404);
  assert.equal(httpTarget.contentType, 'text/plain; charset=utf-8');
  assert.equal(httpTarget.contentLength, '9');
  assert.equal(httpTarget.body, 'Not Found');

  const bracketTarget = await sendRequestTarget('http://[');
  assert.equal(bracketTarget.status, 404);
  assert.equal(bracketTarget.contentType, 'text/plain; charset=utf-8');
  assert.equal(bracketTarget.contentLength, '9');
  assert.equal(bracketTarget.body, 'Not Found');

  const stillServing = await fetch(`${baseUrl}/hello`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  assert.equal(stillServing.status, 200);
  assert.equal(await stillServing.text(), 'Hello world');
});
