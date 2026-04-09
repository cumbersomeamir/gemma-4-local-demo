import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const baseDir = fileURLToPath(new URL('.', import.meta.url));
const host = '127.0.0.1';
const port = Number(process.env.PORT || 4173);
const ollamaBase = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mov': 'video/quicktime',
  '.mp4': 'video/mp4',
  '.zip': 'application/zip'
};

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

async function readBody(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
  }
  return body ? JSON.parse(body) : {};
}

async function fetchStatus() {
  const response = await fetch(`${ollamaBase}/api/tags`);
  const data = await response.json();
  return { ok: response.ok, models: data.models || [] };
}

async function fetchChat(payload) {
  const messages = [];
  if (payload.system) {
    messages.push({ role: 'system', content: payload.system });
  }

  messages.push({
    role: 'user',
    content: payload.prompt,
    ...(payload.images?.length ? { images: payload.images } : {})
  });

  const started = Date.now();
  const response = await fetch(`${ollamaBase}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: payload.model,
      stream: false,
      messages,
      options: {
        temperature: payload.temperature ?? 0.3
      }
    })
  });

  const data = await response.json();
  return {
    ok: response.ok,
    seconds: (Date.now() - started) / 1000,
    data
  };
}

async function serveStatic(res, pathname) {
  const target = pathname === '/' ? '/index.html' : pathname;
  const safePath = normalize(target).replace(/^(\.\.[/\\])+/, '');
  const filePath = join(baseDir, safePath);
  const fileStat = await stat(filePath);
  if (!fileStat.isFile()) {
    throw new Error('Not a file');
  }

  res.writeHead(200, { 'Content-Type': contentTypes[extname(filePath)] || 'application/octet-stream' });
  createReadStream(filePath).pipe(res);
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (req.method === 'GET' && url.pathname === '/api/status') {
      const status = await fetchStatus();
      sendJson(res, status.ok ? 200 : 502, status.ok ? status : { ok: false, error: 'Ollama status check failed' });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/chat') {
      const payload = await readBody(req);
      if (!payload.model || !payload.prompt) {
        sendJson(res, 400, { ok: false, error: 'Missing model or prompt' });
        return;
      }

      const result = await fetchChat(payload);
      if (!result.ok) {
        sendJson(res, 502, { ok: false, error: result.data?.error || 'Local Ollama chat failed' });
        return;
      }

      sendJson(res, 200, {
        ok: true,
        response: result.data?.message?.content || '',
        evalCount: result.data?.eval_count || 0,
        promptEvalCount: result.data?.prompt_eval_count || 0,
        seconds: result.seconds
      });
      return;
    }

    if (req.method === 'GET') {
      await serveStatic(res, url.pathname);
      return;
    }

    sendJson(res, 404, { ok: false, error: 'Not found' });
  } catch (error) {
    if (String(error?.message || '').includes('ENOENT') || String(error?.message || '').includes('Not a file')) {
      sendJson(res, 404, { ok: false, error: 'Not found' });
      return;
    }

    sendJson(res, 500, { ok: false, error: error.message || 'Server error' });
  }
}).listen(port, host, () => {
  console.log(`Gemma 4 demo server listening at http://${host}:${port}`);
});
