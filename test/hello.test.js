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

before(async () => {
  server = createServer(handleRequest);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
});

/**
 * Sends a request whose target `fetch` refuses to build, and resolves with the
 * status and the body the server answered.
 * @param {string} path - the request target to send verbatim
 * @returns {Promise<{status: number, body: string}>}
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
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    clientRequest.on('error', reject);
    clientRequest.end();
  });
}

test('GET /hello returns 200 with the exact body', async () => {
  const res = await fetch(`${baseUrl}/hello`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(res.headers.get('content-length'), '11');
  const body = await res.text();
  assert.equal(body, 'Hello world');
});

test('GET /hello ignores a query string', async () => {
  const res = await fetch(`${baseUrl}/hello?name=world`);
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.equal(body, 'Hello world');
});

test('GET /hello/ is rejected', async () => {
  const res = await fetch(`${baseUrl}/hello/`);
  assert.equal(res.status, 404);
  const body = await res.text();
  assert.equal(body, 'Not Found');
});

test('GET /Hello is rejected because matching is case sensitive', async () => {
  const res = await fetch(`${baseUrl}/Hello`);
  assert.equal(res.status, 404);
  const body = await res.text();
  assert.equal(body, 'Not Found');
});

test('GET / is rejected', async () => {
  const res = await fetch(`${baseUrl}/`);
  assert.equal(res.status, 404);
  const body = await res.text();
  assert.equal(body, 'Not Found');
});

test('POST /hello is rejected', async () => {
  const res = await fetch(`${baseUrl}/hello`, { method: 'POST' });
  assert.equal(res.status, 404);
  const body = await res.text();
  assert.equal(body, 'Not Found');
});

test('HEAD /hello is rejected with an empty body', async () => {
  const res = await fetch(`${baseUrl}/hello`, { method: 'HEAD' });
  // The route is GET-only, so HEAD takes the 404 branch; Node then suppresses
  // the body and sends no Content-Length, which is why neither is asserted.
  assert.equal(res.status, 404);
  const body = await res.text();
  assert.equal(body, '');
});

test('malformed request targets are answered without stopping the server', async () => {
  const doubleSlash = await fetch(`${baseUrl}//`);
  assert.equal(doubleSlash.status, 404);
  assert.equal(await doubleSlash.text(), 'Not Found');

  // fetch parses its argument as a URL and rejects 'http://' and 'http://['
  // client-side, so they reach the server only through node:http.
  const httpTarget = await sendRequestTarget('http://');
  assert.equal(httpTarget.status, 404);
  assert.equal(httpTarget.body, 'Not Found');

  const bracketTarget = await sendRequestTarget('http://[');
  assert.equal(bracketTarget.status, 404);
  assert.equal(bracketTarget.body, 'Not Found');

  const stillServing = await fetch(`${baseUrl}/hello`);
  assert.equal(stillServing.status, 200);
  assert.equal(await stillServing.text(), 'Hello world');
});
