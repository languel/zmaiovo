import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { openaiDemoPlugin } from './server/openaiDemo';
import { zmaiovoPrivateBrainsPlugin } from './server/zmaiovoPrivateBrains';
import { zmaiovoSiwcPlugin } from './server/zmaiovoSiwc';

/**
 * Prevent Vite's SPA fallback from returning index.html (200 OK) for missing
 * optional files under /models/ or /vendor/, which breaks Transformers.js JSON probing.
 */
function strictPublicStaticPlugin(): Plugin {
  const publicDir = path.resolve(__dirname, 'public');
  return {
    name: 'strict-public-static',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = (req.url || '').split('?')[0];
        if (rawUrl.startsWith('/models/') || rawUrl.startsWith('/vendor/')) {
          const decoded = decodeURIComponent(rawUrl);
          const candidate = path.resolve(publicDir, '.' + decoded);
          if (!candidate.startsWith(publicDir) || !fs.existsSync(candidate) || fs.statSync(candidate).isDirectory()) {
            res.statusCode = 404;
            res.end('Not found');
            return;
          }
        }
        next();
      });
    },
  };
}

function seloBridgePlugin(director = false): Plugin {
  const endpoint = director ? '/__zmaiovo_director' : '/__seloai_bridge';
  const queue: Array<{
    id: string;
    name: string;
    args: any;
    resolve: (v: any) => void;
    reject: (e: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }> = [];
  const inflight = new Map<
    string,
    { resolve: (v: any) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }
  >();

  const readJson = (req: any): Promise<any> =>
    new Promise((resolve, reject) => {
      let body = '';
      req.on('data', (chunk: Buffer) => {
        body += chunk.toString();
      });
      req.on('end', () => {
        try {
          resolve(body ? JSON.parse(body) : {});
        } catch (err) {
          reject(err);
        }
      });
      req.on('error', reject);
    });

  return {
    name: director ? 'zmaiovo-director' : 'selo-mcp-dev-bridge',
    configureServer(server) {
      server.middlewares.use(endpoint, async (req, res, next) => {
        if (director) {
          res.setHeader('Cache-Control','no-store');
          if (!['::1','127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') ||
              !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host ?? '') ||
              (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) ||
              (req.method === 'POST' && !req.headers['content-type']?.startsWith('application/json'))) {
            res.statusCode = 403;
            res.end();
            return;
          }
        }
        const sub = (req.url || '').split('?')[0];
        if (sub === '/pending' && req.method === 'GET') {
          const item = queue.shift();
          res.setHeader('Content-Type', 'application/json');
          if (!item) {
            res.end('null');
            return;
          }
          // The tab has it: give the call time to finish (a character may be answering).
          clearTimeout(item.timer);
          const timer = setTimeout(() => {
            inflight.delete(item.id);
            item.reject(new Error('The SeloAI tab took too long to answer (timeout).'));
          }, 60_000);
          inflight.set(item.id, { resolve: item.resolve, reject: item.reject, timer });
          res.end(JSON.stringify({ id: item.id, name: item.name, args: item.args }));
          return;
        }
        if (sub === '/reply' && req.method === 'POST') {
          try {
            const data = await readJson(req);
            const entry = inflight.get(data.id);
            if (entry) {
              clearTimeout(entry.timer);
              inflight.delete(data.id);
              if (data.ok) entry.resolve(data.result);
              else entry.reject(new Error(data.error || 'Tool call failed'));
            }
            res.setHeader('Content-Type', 'application/json');
            res.end('{"ok":true}');
          } catch (err: any) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: err?.message || String(err) }));
          }
          return;
        }
        if (sub === '/call' && req.method === 'POST') {
          try {
            const data = await readJson(req);
            if (director && data.name !== 'zmaiovo_director') throw new Error('Unknown director tool');
            const id = `mcp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            const result = await new Promise((resolve, reject) => {
              const timer = setTimeout(() => {
                const idx = queue.findIndex((q) => q.id === id);
                if (idx >= 0) queue.splice(idx, 1);
                inflight.delete(id);
                reject(new Error(director ? 'No active debug tab with agent controls.' : 'No active SeloAI browser tab answered within timeout.'));
              }, 3000);
              queue.push({ id, name: data.name, args: data.args ?? {}, resolve, reject, timer });
            });
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, result }));
          } catch (err: any) {
            res.statusCode = 502;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: err?.message || String(err) }));
          }
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Server-only variables; never use a VITE_ prefix for these credentials.
  const privateEnv = loadEnv(mode, process.cwd(), [
    'PRATT_LLM_API_KEY', 'OPENROUTER_API_KEY', 'NVIDIA_', 'ZMAIOVO_',
  ]);
  return {
    base: process.env.VITE_BASE_PATH || '/',
    plugins: [
      react(), strictPublicStaticPlugin(), seloBridgePlugin(), seloBridgePlugin(true), openaiDemoPlugin(),
      zmaiovoPrivateBrainsPlugin(privateEnv),
      zmaiovoSiwcPlugin({ enabled: () => privateEnv.ZMAIOVO_SIWC === '1' }),
    ],
    build: { target: 'esnext', rollupOptions: { input: ['index.html', 'catalog.html'] } },
    worker: { format: 'es' },
    // Keep Phonon's CPU worker and WASM URLs relative to its package in dev.
    optimizeDeps: { exclude: ['@huggingface/transformers', 'phonon-webgpu'] },
  };
});
