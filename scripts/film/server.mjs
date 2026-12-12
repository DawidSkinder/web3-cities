// Only accept numbered image frames and diagnostics from the local capture page.
import { createServer } from 'vite';
import { readFileSync, writeFileSync, existsSync, renameSync, appendFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
const work = resolve('..'),
  key = randomBytes(16).toString('hex');
const server = await createServer({
  configFile: false,
  esbuild: { jsx: 'automatic' },
  server: { host: '127.0.0.1', port: 4589, strictPort: true },
  plugins: [
    {
      name: 'capture',
      configureServer(server) {
        server.middlewares.use('/film', async (req, res) => {
          if (req.method === 'GET' && /^\/(frames|preview|vertical)\/old_[0-9]{4}\.jpg$/.test(req.url)) {
            const image = work + req.url;
            if (!existsSync(image)) {
              res.writeHead(404);
              return res.end();
            }
            res.setHeader('content-type', 'image/jpeg');
            res.setHeader('cache-control', 'no-store');
            return res.end(readFileSync(image));
          }
          if (req.headers['x-key'] !== key) {
            res.writeHead(403);
            res.end();
            return;
          }
          const path = req.url.slice(1);
          if (path === 'next') {
            if (!existsSync(work + '/job.json')) return res.end('null');
            renameSync(work + '/job.json', work + '/active.json');
            return res.end(readFileSync(work + '/active.json'));
          }
          if (!/^(log|(?:frames|preview|vertical)\/[a-z0-9_-]+\.jpg)$/.test(path)) {
            res.writeHead(400);
            return res.end();
          }
          const b = [];
          for await (const chunk of req) b.push(chunk);
          const data = Buffer.concat(b);
          if (path === 'log') {
            appendFileSync(work + '/log', data + '\n');
            console.log(data.toString().slice(0, 200));
          } else writeFileSync(work + '/' + path, data);
          res.end('ok');
        });
      },
      transformIndexHtml(html) {
        return html.replace('RENDERKEY', key);
      }
    }
  ]
});
await server.listen();
server.printUrls();
