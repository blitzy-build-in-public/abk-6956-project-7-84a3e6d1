# nodejs-hello-tutorial — GET /hello

## What this is

A tutorial that serves one endpoint, `GET /hello`, answering with the body `Hello world`, built on Node.js's built-in HTTP server with no dependencies.

## Prerequisites

Node.js 22.23.5 or newer, and nothing else. `npm` ships with Node.js, so `npm start` and `npm test` work as soon as Node.js does; the verification step below uses `curl`, which is present on macOS and most Linux systems.

Check the version you have:

```bash
node --version
```

The output must read `v22.23.5` or a higher version number.

## Install

There is nothing to install and nothing to run first. The project has no dependencies, so it needs no install step, no lockfile and no build: `npm start` works immediately in a fresh clone.

## Run

From the repository root, start the server:

```console
$ npm start
Listening on http://127.0.0.1:3000/hello
```

It binds `127.0.0.1` — the loopback address, so this machine only — on port `3000`. To use a different port, pass `PORT` for that one command:

```bash
PORT=4000 npm start
```

That prints `Listening on http://127.0.0.1:4000/hello` and serves the same endpoint on port `4000`. Leave the process running and open a second terminal for the next section; press `Ctrl+C` in the first to stop it.

## Verify

Ask the running server for the endpoint with any HTTP client. `curl` is used here, and the commands assume the default port `3000`.

```console
$ curl -i http://127.0.0.1:3000/hello
HTTP/1.1 200 OK
Content-Type: text/plain; charset=utf-8
Date: Mon, 23 Nov 2026 06:52:37 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Content-Length: 11

Hello world
```

The status line `HTTP/1.1 200 OK`, the header `Content-Type: text/plain; charset=utf-8`, the header `Content-Length: 11`, the blank line and then the body are the response this tutorial promises. The body is exactly eleven bytes long, with no trailing newline, which counting the bytes confirms:

```console
$ curl -s http://127.0.0.1:3000/hello | wc -c
      11
```

`/hello/` — the same path with a trailing slash — is a different path, and it is not served:

```console
$ curl -i http://127.0.0.1:3000/hello/
HTTP/1.1 404 Not Found
Content-Type: text/plain; charset=utf-8
Date: Mon, 23 Nov 2026 06:52:37 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Content-Length: 9

Not Found
```

Only the status line, `Content-Type`, `Content-Length` and the body are promised: `Date`, `Connection`, `Keep-Alive` and the order and casing of the headers are produced by Node.js and vary by client and Node.js version, `npm` may print its own two-line command banner above the listening line, and the spacing of the number `wc -c` prints is an artefact of the platform's `wc`.

The path is matched exactly and case-sensitively, so `/Hello` and `/HELLO` are not the endpoint and get the same `404 Not Found` response, as does any request whose method is not `GET` — there is no separate 405 response. A query string is ignored, so `/hello?name=world` answers with the same `Hello world`.

## Where the code lives

Two source files hold the whole server, and the manifest beside them declares how it runs.

- `src/index.js` opens the port. It reads `PORT` once at startup (`Number(process.env.PORT ?? 3000)`), creates the server around `handleRequest`, listens on `127.0.0.1`, and prints the listening line. It holds no routing logic.
- `src/handler.js` holds `handleRequest(req, res)`, its only export and the only function that decides between the 200 and the 404. It imports nothing; the request and the response arrive as its arguments.
- `package.json` sets `"type": "module"` so Node.js reads the two source files as ES modules, declares the `engines.node` floor `">=22.23.5"` that the `node --version` check above verifies, and defines the two scripts the earlier sections use — `start` runs `node src/index.js` and `test` runs `node --test`.

The contract strings sit in `src/handler.js` as four constants, so each literal exists in exactly one place:

- `HELLO_PATH = '/hello'` — the one path that is served
- `HELLO_BODY = 'Hello world'` — the body of the 200 response
- `NOT_FOUND_BODY = 'Not Found'` — the body of the 404 response
- `TEXT_PLAIN = 'text/plain; charset=utf-8'` — the content type of every response

Each branch sets `res.statusCode` and the `Content-Type` header, then calls `res.end` once with its body, which lets Node.js derive the `Content-Length` from that body. The request target is reduced with `req.url.split('?')[0]` and compared as a plain string rather than parsed with the `URL` constructor, so a target a URL parser would reject — `//`, for example — is answered with the 404 response instead of throwing.

## Run the tests

```bash
npm test
```

`npm test` runs `node --test`, which finds `test/hello.test.js` and runs its eight cases. The suite mounts the same `handleRequest` production mounts on a server of its own bound to port `0`, so it needs neither the tutorial server nor a specific port, and it closes that server when the run ends. The cases assert:

- `GET /hello` answers `200` with `Content-Type: text/plain; charset=utf-8`, `Content-Length: 11` and the body `Hello world`.
- A query string is ignored: `GET /hello?name=world` answers with the same `Hello world`.
- A trailing slash is a different path: `GET /hello/` answers `404` with `Content-Type: text/plain; charset=utf-8`, `Content-Length: 9` and the body `Not Found`.
- Matching is case-sensitive: `GET /Hello` answers `404` with `Content-Type: text/plain; charset=utf-8`, `Content-Length: 9` and the body `Not Found`.
- An unknown path is rejected: `GET /` answers `404` with `Content-Type: text/plain; charset=utf-8`, `Content-Length: 9` and the body `Not Found`.
- A wrong method is rejected: `POST /hello` answers `404` with `Content-Type: text/plain; charset=utf-8`, `Content-Length: 9` and the body `Not Found`.
- `HEAD /hello` answers `404` with `Content-Type: text/plain; charset=utf-8` and an empty body, the deviation described below.
- Malformed request targets — `//`, `http://` and `http://[` — are each answered `404` with `Content-Type: text/plain; charset=utf-8`, `Content-Length: 9` and the body `Not Found`, and a `GET /hello` sent afterwards still answers `200`, which shows the process survived them.

## Troubleshooting

- **`EADDRINUSE`** — the port is already taken. Start the server with a different one, `PORT=4000 npm start`, and use that port in the `curl` commands.
- **`curl: (7) Failed to connect`** — nothing is listening on that address and port: check that the server is still running in the other terminal, and that the port in the URL is the one it printed.
- **A request from another machine does not connect** — the server binds `127.0.0.1`, so it accepts connections only from the machine running it. That restriction is deliberate.

## What is deliberately absent, and the one deviation

This tutorial exists to show one endpoint, so several things a larger service would carry are missing on purpose: there is no database or other stored state, no authentication or authorization, no container image, no CI, and no deployment automation. The only setting is `PORT`.

One deviation from the HTTP standard is deliberate. Section 9.3.2 of RFC 9110 says `HEAD` should answer with the same status and headers as `GET` and no content, which would make `HEAD /hello` a `200`. This server routes on `GET` only, so `HEAD /hello` takes the same `404` branch as any other method and answers with headers only and no `Content-Length`, because Node.js suppresses the body of a `HEAD` response. One method comparison keeps the routing readable, and the endpoint this tutorial documents is the one a client calls with `GET`.
