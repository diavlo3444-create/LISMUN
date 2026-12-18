import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {INDEXABLE_ROUTES, injectRouteSeoIntoHtml} from './src/shared/seo';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Also generates per-route pre-rendered SEO HTML
      // shells (with canonical tags, JSON-LD, and crawlable semantic content).
      {
        name: 'copy-unbundled-src-assets-and-seo-shells',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }

          const distIndexPath = path.join(distDir, 'index.html');
          if (!fs.existsSync(distIndexPath)) {
            return;
          }

          const baseTemplate = fs.readFileSync(distIndexPath, 'utf8');
          const verification = {
            google:
              process.env.VITE_GOOGLE_SITE_VERIFICATION ||
              process.env.GOOGLE_SITE_VERIFICATION,
            bing:
              process.env.VITE_BING_SITE_VERIFICATION ||
              process.env.BING_SITE_VERIFICATION,
          };

          for (const route of INDEXABLE_ROUTES) {
            const routeHtml = injectRouteSeoIntoHtml(
              baseTemplate,
              route,
              verification
            );
            const targetPath =
              route === '/'
                ? distIndexPath
                : path.join(distDir, route.slice(1), 'index.html');
            fs.mkdirSync(path.dirname(targetPath), {recursive: true});
            fs.writeFileSync(targetPath, routeHtml, 'utf8');
          }
        },
      },
    ],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'three',
        'three/addons/controls/OrbitControls.js',
        'three/addons/environments/RoomEnvironment.js',
        'gsap',
        'gsap/ScrollTrigger',
        'lucide-react',
        'motion/react',
        'd3-geo',
        'topojson-client',
        'jsqr',
        'libphonenumber-js',
        'qrcode.react',
      ],
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
