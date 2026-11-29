import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiApp } from './src/server/app.ts';
import { isDatabaseConfigured } from './src/server/db/pool.ts';
import { runMigrationsAndSeed } from './src/server/db/migrate.ts';
import { injectRouteSeoIntoHtml, resolveRouteSeo } from './src/shared/seo.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getSiteVerificationTokens() {
  return {
    google:
      process.env.VITE_GOOGLE_SITE_VERIFICATION ||
      process.env.GOOGLE_SITE_VERIFICATION,
    bing:
      process.env.VITE_BING_SITE_VERIFICATION ||
      process.env.BING_SITE_VERIFICATION,
  };
}

async function startServer() {
  const app = createApiApp();
  const isProd = process.env.NODE_ENV === 'production';

  if (isDatabaseConfigured()) {
    try {
      await runMigrationsAndSeed();
      console.log('[lismun-db] Neon PostgreSQL schema verified & seeded.');
    } catch (err) {
      console.error(
        '[lismun-db] Schema initialization deferred:',
        err instanceof Error ? err.message : err
      );
    }
  } else {
    console.warn(
      '[lismun-db] DATABASE_URL not set; public showcase active and API DB routes awaiting secret.'
    );
  }

  // Explicit crawler endpoints before SPA/Vite middleware
  const staticRoot = isProd
    ? path.resolve(__dirname, 'dist')
    : path.resolve(__dirname, 'public');

  app.get('/robots.txt', (_req, res) => {
    const robotsPath = path.join(staticRoot, 'robots.txt');
    if (fs.existsSync(robotsPath)) {
      res.type('text/plain; charset=utf-8').sendFile(robotsPath);
      return;
    }
    res.status(404).type('text/plain').send('Not Found');
  });

  app.get('/sitemap.xml', (_req, res) => {
    const sitemapPath = path.join(staticRoot, 'sitemap.xml');
    if (fs.existsSync(sitemapPath)) {
      res.type('application/xml; charset=utf-8').sendFile(sitemapPath);
      return;
    }
    res.status(404).type('text/plain').send('Not Found');
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      try {
        const rawHtml = fs.readFileSync(
          path.resolve(__dirname, 'index.html'),
          'utf8'
        );
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const seo = resolveRouteSeo(req.path);
        const finalHtml = injectRouteSeoIntoHtml(
          transformed,
          req.path,
          getSiteVerificationTokens()
        );
        if (!seo.indexable) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(finalHtml);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      const seo = resolveRouteSeo(req.path);
      if (!seo.indexable) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      }
      const routeHtmlPath =
        seo.pathname === '/'
          ? path.join(distDir, 'index.html')
          : path.join(distDir, seo.pathname.slice(1), 'index.html');
      if (seo.indexable && fs.existsSync(routeHtmlPath)) {
        res.sendFile(routeHtmlPath);
        return;
      }
      const baseHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
      res
        .status(200)
        .set({ 'Content-Type': 'text/html; charset=utf-8' })
        .end(injectRouteSeoIntoHtml(baseHtml, req.path, getSiteVerificationTokens()));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`[lismun-server] Running on http://0.0.0.0:${port}`);
  });
}

startServer();
