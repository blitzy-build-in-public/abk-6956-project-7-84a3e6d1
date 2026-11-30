const HELLO_PATH = '/hello';
const HELLO_BODY = 'Hello world';
const NOT_FOUND_BODY = 'Not Found';
const TEXT_PLAIN = 'text/plain; charset=utf-8';

/**
 * Answers a single request: 200 with `Hello world` for `GET /hello`, 404 with
 * `Not Found` for every other method and every other request path.
 * @param {IncomingMessage} req - the request being served
 * @param {ServerResponse} res - the response to write the reply to
 * @returns {undefined}
 */
export function handleRequest(req, res) {
  // Discard any request body so it is not left unread on a keep-alive connection.
  req.resume();

  // Split the target instead of parsing it: the URL constructor throws on
  // targets the HTTP parser accepts (`//`, `http://`), and the match must be
  // exact and case-sensitive, with any query string ignored.
  const requestPath = req.url.split('?')[0];

  if (req.method === 'GET' && requestPath === HELLO_PATH) {
    res.statusCode = 200;
    res.setHeader('Content-Type', TEXT_PLAIN);
    res.end(HELLO_BODY);
  } else {
    res.statusCode = 404;
    res.setHeader('Content-Type', TEXT_PLAIN);
    res.end(NOT_FOUND_BODY);
  }
}
