import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * Runs the same Web-standard handler locally that Netlify runs in production,
 * so `npm run dev` can exercise the real AI proxy without a second process.
 */
function aiDevProxy(): Plugin {
  return {
    name: 'first-call-ai-dev-proxy',
    configureServer(server) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        if (url.pathname !== '/api/ai-parse') return next();

        try {
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(Buffer.from(chunk));
          const headers = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (typeof value === 'string') headers.set(key, value);
            else if (Array.isArray(value)) headers.set(key, value.join(', '));
          }
          const init: RequestInit = { method: req.method ?? 'GET', headers };
          if (req.method && !['GET', 'HEAD'].includes(req.method)) {
            init.body = Buffer.concat(chunks);
          }

          const mod = await server.ssrLoadModule('/netlify/functions/ai-parse.ts');
          const response: Response = await mod.default(new Request(url, init));
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (error) {
          console.error('[ai-parse] dev handler failed', error);
          res.statusCode = 500;
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ error: 'The AI helper could not run.' }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Loads .env without exposing anything to the client bundle. Only VITE_*
  // variables are ever inlined by Vite, and our key deliberately is not one.
  const env = loadEnv(mode, process.cwd(), '');
  process.env.OPENROUTER_API_KEY ||= env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_MODEL ||= env.OPENROUTER_MODEL;

  return {
    base: './',
    plugins: [
      react(),
      aiDevProxy(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
        manifest: {
          name: 'First Call — Call Sheet',
          short_name: 'First Call',
          description:
            'A tiny call sheet for small film crews. Add the shoot, scenes and cast, then share a clean time-ordered sheet.',
          theme_color: '#f3f1ec',
          background_color: '#f3f1ec',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '.',
          scope: '.',
          categories: ['productivity', 'utilities'],
          icons: [
            { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
        },
      }),
    ],
    server: {
      port: 5173,
    },
  };
});
