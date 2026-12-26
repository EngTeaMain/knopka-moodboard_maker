// «Кнопка» — локальный статический сервер без зависимостей.
// Запуск: node server.mjs [порт] [--open]
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const BASE_PORT = 4173;
const MAX_PORT = 4183;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

const args = process.argv.slice(2);
const open = args.includes('--open');
const portArg = args.find((a) => /^\d+$/.test(a));
const envPort = /^\d+$/.test(process.env.PORT || '') ? process.env.PORT : null;
const startPort = portArg ? Number(portArg) : envPort ? Number(envPort) : BASE_PORT;
// Штатный диапазон 4173–4183; для своего порта выше диапазона даём ещё 10 попыток.
const endPort = Math.max(MAX_PORT, startPort + 10);

function sendText(res, status, text, extra = {}) {
  const body = Buffer.from(text, 'utf8');
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    ...extra,
  });
  res.end(res.req.method === 'HEAD' ? undefined : body);
}

function resolvePath(reqUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(reqUrl, 'http://localhost').pathname);
  } catch {
    return null;
  }
  if (pathname.includes('\0')) return null;
  // На Windows обратный слэш — разделитель, поэтому нормализуем его до проверки.
  pathname = pathname.replace(/\\/g, '/');
  if (pathname.endsWith('/')) pathname += 'index.html';
  const target = path.resolve(ROOT, '.' + pathname);
  if (target !== ROOT && !target.startsWith(ROOT + path.sep)) return null;
  return target;
}

async function handle(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendText(res, 405, '405 — метод не поддерживается', { Allow: 'GET, HEAD' });
    return;
  }

  const target = resolvePath(req.url || '/');
  if (!target) {
    sendText(res, 403, '403 — доступ запрещён');
    return;
  }

  let file = target;
  try {
    let info = await stat(file);
    if (info.isDirectory()) {
      file = path.join(file, 'index.html');
      info = await stat(file);
    }
    if (!info.isFile()) throw new Error('not a file');

    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = createReadStream(file);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  } catch {
    sendText(res, 404, '404 — не найдено');
  }
}

function openBrowser(url) {
  try {
    let cmd;
    let cmdArgs;
    if (process.platform === 'win32') {
      cmd = 'cmd';
      cmdArgs = ['/c', 'start', '', url];
    } else if (process.platform === 'darwin') {
      cmd = 'open';
      cmdArgs = [url];
    } else {
      cmd = 'xdg-open';
      cmdArgs = [url];
    }
    const child = spawn(cmd, cmdArgs, { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
  } catch {
    // Браузер открыть не удалось — не страшно, адрес уже напечатан.
  }
}

const server = http.createServer((req, res) => {
  handle(req, res).catch(() => {
    if (!res.headersSent) sendText(res, 500, '500 — ошибка сервера');
    else res.destroy();
  });
});

function listen(port) {
  server.once('error', onError);
  function onError(err) {
    server.removeListener('listening', onListening);
    if (err.code === 'EADDRINUSE' && port < endPort) {
      listen(port + 1);
      return;
    }
    if (err.code === 'EADDRINUSE') {
      process.stderr.write(`Порты ${startPort}–${endPort} заняты. Освободите один из них и повторите запуск.\n`);
    } else {
      process.stderr.write(`Не удалось запустить сервер на порту ${port}: ${err.message}\n`);
    }
    process.exit(1);
  }
  function onListening() {
    server.removeListener('error', onError);
    const url = `http://localhost:${port}/`;
    process.stdout.write(`Кнопка → ${url}\nОстановить сервер: Ctrl+C\n`);
    if (open) openBrowser(url);
  }
  server.once('listening', onListening);
  server.listen(port, '127.0.0.1');
}

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 300).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

listen(startPort);
