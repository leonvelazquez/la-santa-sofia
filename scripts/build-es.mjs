#!/usr/bin/env node
/**
 * Builds static Spanish version (/es/index.html) from index.html
 * so Google and AI crawlers (GPTBot, ClaudeBot, PerplexityBot) read
 * pre-rendered Spanish HTML with its own canonical URL and hreflang.
 *
 * Usage: node scripts/build-es.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcPath = path.join(rootDir, 'index.html');
const outDir = path.join(rootDir, 'es');
const outPath = path.join(outDir, 'index.html');

const srcHtml = fs.readFileSync(srcPath, 'utf8');

// 1. Extract the `const copy = { ... };` dictionary directly from index.html
const copyStart = srcHtml.indexOf('const copy = {');
if (copyStart === -1) throw new Error('Could not find `const copy = {` in index.html');
const fnMarker = srcHtml.indexOf('function setLanguage(', copyStart);
if (fnMarker === -1) throw new Error('Could not find `function setLanguage(` after copy object');

const copyCode = srcHtml.slice(copyStart, fnMarker) + '\ncopy;';
const copy = vm.runInNewContext(copyCode, {});
const es = copy.es;
if (!es) throw new Error('Could not extract copy.es');

const escapeHtml = (str) =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const escapeAttr = (str) =>
  escapeHtml(str).replace(/"/g, '&quot;');

let out = srcHtml;

// 2. HTML lang, canonical, title, meta description & OpenGraph/Twitter tags
out = out.replace('<html lang="en">', '<html lang="es">');
out = out.replace(
  '<link rel="canonical" href="https://lasantasofia.com/" />',
  '<link rel="canonical" href="https://lasantasofia.com/es/" />'
);

const esTitle = es['meta.title'] || 'Santa Sofía® | Ceremonias Mayas Sagradas y Yoga en Akumal';
const esDesc =
  'Ceremonias Mayas y Simbólicas bilingües en el Centro Ceremonial de Santa Sofía (Cenote + Playa en Bahía de Akumal), Akumal, Puerto Aventuras y Tulum, Retiros de Mujeres y Yoga en Akumal.';

out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(esTitle)}</title>`);
out = out.replace(
  /<meta name="description" content="[^"]*" \/>/,
  `<meta name="description" content="${escapeAttr(esDesc)}" />`
);
out = out.replace(
  '<meta property="og:url" content="https://lasantasofia.com/" />',
  '<meta property="og:url" content="https://lasantasofia.com/es/" />'
);
out = out.replace(
  /<meta property="og:title" content="[^"]*" \/>/,
  `<meta property="og:title" content="${escapeAttr(esTitle)}" />`
);
out = out.replace(
  /<meta property="og:description" content="[^"]*" \/>/,
  `<meta property="og:description" content="${escapeAttr(esDesc)}" />`
);
out = out.replace(
  /<meta name="twitter:title" content="[^"]*" \/>/,
  `<meta name="twitter:title" content="${escapeAttr(esTitle)}" />`
);
out = out.replace(
  /<meta name="twitter:description" content="[^"]*" \/>/,
  `<meta name="twitter:description" content="${escapeAttr(esDesc)}" />`
);

// 3. Rewrite relative asset & favicon paths for /es/ subdirectory
out = out
  .replace(/(href|src|poster)="assets\//g, '$1="../assets/')
  .replace(/(href)="(favicon[^"]+|apple-touch-icon\.png)"/g, '$1="../$2"')
  .replace(/'assets\/images\//g, "'../assets/images/");

// 4. Update language toggle aria-pressed defaults
out = out
  .replace(/(id="langEn"[^>]*aria-pressed=")true(")/, '$1false$2')
  .replace(/(id="langEs"[^>]*aria-pressed=")false(")/, '$1true$2');

// 5. Pre-render [data-i18n-placeholder]
out = out.replace(
  /(<[^>]*data-i18n-placeholder="([^"]+)"[^>]*?)\splaceholder="[^"]*"([^>]*>)/g,
  (full, pre, key, post) => (es[key] ? `${pre} placeholder="${escapeAttr(es[key])}"${post}` : full)
);
out = out.replace(
  /(<[^>]*?)\splaceholder="[^"]*"([^>]*data-i18n-placeholder="([^"]+)"[^>]*>)/g,
  (full, pre, post, key) => (es[key] ? `${pre} placeholder="${escapeAttr(es[key])}"${post}` : full)
);

// 6. Pre-render [data-i18n] and [data-i18n-html] in the HTML body (before <script>)
const scriptIdx = out.indexOf('<script>', out.indexOf('</main>'));
let headAndBody = scriptIdx !== -1 ? out.slice(0, scriptIdx) : out;
const tailScripts = scriptIdx !== -1 ? out.slice(scriptIdx) : '';

// Replace inner content of elements with data-i18n-html="..." (non-nested same tag)
headAndBody = headAndBody.replace(
  /<([a-z0-9]+)([^>]*\bdata-i18n-html="([^"]+)"[^>]*)>([\s\S]*?)<\/\1>/gi,
  (full, tag, attrs, key, inner) => (es[key] ? `<${tag}${attrs}>${es[key]}</${tag}>` : full)
);

// Replace inner text of elements with data-i18n="..."
headAndBody = headAndBody.replace(
  /<([a-z0-9]+)([^>]*\bdata-i18n="([^"]+)"[^>]*)>([\s\S]*?)<\/\1>/gi,
  (full, tag, attrs, key, inner) => (es[key] ? `<${tag}${attrs}>${escapeHtml(es[key])}</${tag}>` : full)
);

out = headAndBody + tailScripts;

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, out, 'utf8');
console.log(`Generated ${path.relative(rootDir, outPath)} (${out.length.toLocaleString()} bytes) with ${Object.keys(es).length} ES keys.`);
