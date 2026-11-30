const GREETING_PATH = '/greet';
const GREETING_BODY = 'Greetings from main';

export function handleRequest(req, res) {
  const path = new URL(req.url, 'http://localhost').pathname;

  if (path === GREETING_PATH) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: GREETING_BODY }));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'not found' }));
}
