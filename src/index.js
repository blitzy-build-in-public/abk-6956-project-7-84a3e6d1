import { createServer } from 'node:http';

import { handleRequest } from './handler.js';

const port = Number(process.env.PORT ?? 3000);

createServer(handleRequest).listen(port, '127.0.0.1', () => {
  console.log(`Listening on http://127.0.0.1:${port}/hello`);
});
