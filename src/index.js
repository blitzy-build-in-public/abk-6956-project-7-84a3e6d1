import http from 'node:http';

import { handleRequest } from './handler.js';

const PORT = Number(process.env.APP_PORT ?? 8080);

http.createServer(handleRequest).listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});
