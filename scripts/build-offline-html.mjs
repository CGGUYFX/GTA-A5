import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { build } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.resolve(rootDir, '.offline-build');

function offlineStubPlugin() {
  return {
    name: 'offline-downloader-stub',
    enforce: 'pre',
    load(id) {
      if (id.replace(/\\/g, '/').endsWith('/src/game/downloadChromebookHtml.ts')) {
        return 'export const IS_OFFLINE_STANDALONE = true;\nexport function downloadChromebookHtml() {}\n';
      }
      return null;
    },
  };
}

async function main() {
  fs.rmSync(outDir, { recursive: true, force: true });

  await build({
    root: rootDir,
    mode: 'production',
    configFile: false,
    logLevel: 'warn',
    plugins: [offlineStubPlugin(), react(), tailwindcss()],
    resolve: {
      alias: {
        '@': rootDir,
      },
    },
    build: {
      outDir,
      emptyOutDir: true,
      cssCodeSplit: false,
      assetsInlineLimit: 1024 * 1024,
      minify: 'esbuild',
      rollupOptions: {
        input: path.resolve(rootDir, 'index.html'),
        output: {
          format: 'iife',
          inlineDynamicImports: true,
          entryFileNames: 'bundle.js',
          assetFileNames: 'bundle.[ext]',
        },
      },
    },
  });

  const html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
  const js = fs.readFileSync(path.join(outDir, 'bundle.js'), 'utf8');
  const cssPath = path.join(outDir, 'bundle.css');
  const css = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : '';

  // Prevent literal </script> inside bundled JS strings from closing the HTML tag
  const safeJs = js.replace(/<\/(script)/gi, '<\\/$1');
  const safeCss = css.replace(/<\/(style)/gi, '<\\/$1');

  let singleFileHtml = html
    .replace(/<link[^>]+rel="stylesheet"[^>]*>/gi, '')
    .replace(/<script[^>]*src="[^"]*bundle\.js"[^>]*><\/script>/gi, '');

  singleFileHtml = singleFileHtml.replace(
    '</head>',
    () => `  <style>${safeCss}</style>\n  </head>`
  );
  singleFileHtml = singleFileHtml.replace(
    '</body>',
    () => `  <script>${safeJs}</script>\n  </body>`
  );

  const publicTarget = path.resolve(rootDir, 'public/gta-a5-chromebook.html');
  const srcTarget = path.resolve(rootDir, 'src/game/chromebookOffline.html');
  fs.writeFileSync(publicTarget, singleFileHtml, 'utf8');
  fs.writeFileSync(srcTarget, singleFileHtml, 'utf8');
  fs.rmSync(outDir, { recursive: true, force: true });

  const kb = (Buffer.byteLength(singleFileHtml, 'utf8') / 1024).toFixed(1);
  console.log(`Built true 3D single-file HTML: ${kb} KB -> public/gta-a5-chromebook.html & src/game/chromebookOffline.html`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
