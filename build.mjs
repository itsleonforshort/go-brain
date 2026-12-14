// Builds each page into ONE html file that opens with a double-click (no server, no internet).
// Run from this folder: node build.mjs
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const mark = 'data:image/png;base64,' + readFileSync(path.join(here, 'assets/go-mark.png')).toString('base64');
const iconSvg = (name) => readFileSync(path.join(here, 'node_modules/@phosphor-icons/core/assets/regular', name + '.svg'), 'utf8')
  .trim().replace('<svg ', '<svg aria-hidden="true" focusable="false" ');

const PAGES = [
  { html: 'src/index.html', js: 'src/main.js', css: 'src/styles.css', out: ['dist/index.html', '../Open GO Brain App.html'], app: ['app.html', 'GO%20Brain%20-%20Full%20App%20Preview.html'] },
  { html: 'src/preview.html', js: 'src/preview.js', css: 'src/preview.css', out: ['dist/app.html', '../GO Brain - Full App Preview.html'], home: ['index.html', 'Open%20GO%20Brain%20App.html'] },
];

for (const p of PAGES) {
  const js = await build({
    entryPoints: [path.join(here, p.js)],
    bundle: true, minify: true, format: 'iife', target: 'es2020', write: false,
    loader: { '.svg': 'text' }, legalComments: 'none',
  });
  const css = await build({
    entryPoints: [path.join(here, p.css)],
    bundle: true, minify: true, write: false,
    loader: { '.woff2': 'dataurl' },
  });
  const jsText = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const html = readFileSync(path.join(here, p.html), 'utf8')
    .replace(/\{\{icon:([a-z-]+)\}\}/g, (_, n) => iconSvg(n))
    .replaceAll('{{MARK}}', mark)
    .replace('{{CSS}}', () => css.outputFiles[0].text)
    .replace('{{JS}}', () => jsText);
  mkdirSync(path.join(here, 'dist'), { recursive: true });
  p.out.forEach((o, i) => {
    const out = path.resolve(here, o);
    // the landing page's sidebar links open the full app next to it: app.html in dist, the full app file in the project folder
    // and the full app's Home link opens the home page next to it
    writeFileSync(out, p.app ? html.replaceAll('{{APP}}', p.app[i]) : html.replaceAll('{{HOME}}', p.home[i]));
    console.log('written', out, Math.round(html.length / 1024) + ' KB');
  });
}
