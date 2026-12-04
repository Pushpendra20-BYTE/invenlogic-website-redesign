import { defineConfig } from 'vite';
import { resolve, relative } from 'node:path';
import { readFileSync, readdirSync, statSync } from 'node:fs';

const root = __dirname;
const SKIP = new Set(['node_modules', 'dist', 'partials', 'public', 'src', 'scripts', 'content', '.git']);

/** Discover every page: *.html at the root plus features/, industries/, compare/ … */
function findPages(dir = root, acc = {}) {
  for (const name of readdirSync(dir)) {
    const full = resolve(dir, name);
    if (statSync(full).isDirectory()) { if (!SKIP.has(name)) findPages(full, acc); continue; }
    if (name.endsWith('.html')) acc[relative(root, full).replace(/\\/g, '/').replace(/\.html$/, '')] = full;
  }
  return acc;
}

/**
 * Tiny build-time include system: replaces <!--@include name--> with
 * partials/name.html so header/footer stay static HTML (SEO friendly)
 * without duplicating markup across pages.
 */
function htmlPartials() {
  const include = (html, depth = 0) =>
    html.replace(/<!--@include\s+([\w-]+)\s*-->/g, (_, name) => {
      if (depth > 5) return '';
      return include(readFileSync(resolve(root, 'partials', `${name}.html`), 'utf8'), depth + 1);
    });
  return {
    name: 'html-partials',
    transformIndexHtml: { order: 'pre', handler: (html) => include(html) },
    handleHotUpdate({ file, server }) {
      if (file.includes('partials')) server.ws.send({ type: 'full-reload' });
    },
  };
}

/** `vite preview`: serve clean URLs like production hosting (/en/about → /en/about.html). */
function cleanUrls() {
  return {
    name: 'clean-urls',
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        const [path, qs = ''] = req.url.split('?');
        if (!/\.[a-z0-9]+$/i.test(path)) {
          const dist = resolve(root, 'dist');
          const candidates = [`${path.replace(/\/$/, '')}.html`, `${path.replace(/\/$/, '')}/index.html`];
          for (const c of candidates) {
            try { if (statSync(resolve(dist, '.' + c)).isFile()) { req.url = c + (qs ? `?${qs}` : ''); break; } } catch (e) { /* try next */ }
          }
        }
        next();
      });
    },
  };
}

export default defineConfig({
  appType: 'mpa',
  plugins: [htmlPartials(), cleanUrls()],
  build: { rollupOptions: { input: findPages() } },
  server: { port: 5173, open: false },
});
