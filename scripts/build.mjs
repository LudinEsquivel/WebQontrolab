// Build de publicación: copia lo público a dist/ tal como debe llegar al navegador.
// - HTML, JS, CSS, SVG, XML y .htaccess sin comentarios.
//   Excepción: los comentarios marcados con "!" (<!--! ... -->, /*! ... */) son
//   las bromas intencionales y se conservan.
// - Sin sourcemaps (terser y csso no generan ninguno; check-dist.mjs lo verifica).
// - Sin console.log/info/debug en site.js ni en los scripts dentro del HTML;
//   console.error y console.warn se quedan. consola.js (easter eggs) es la
//   única excepción, porque su trabajo es justamente escribir en la consola.
// El código fuente del repo no se toca: los comentarios se quedan ahí.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { minify as terser } from 'terser';
import { minify as csso } from 'csso';
import { minify as htmlMinify } from 'html-minifier-terser';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist');

// Solo esto se publica. Notas internas, README, scripts y package.json se quedan fuera.
const PUBLIC = [
  'index.html', '404.html', 'robots.txt', 'sitemap.xml', 'humans.txt', 'passwords.txt',
  '.htaccess', '.well-known', 'assets', 'beta', 'tarjeta', 'privacidad', 'trampas'
];

// Archivos de easter eggs que sí deben llamar a console.log.
const KEEP_CONSOLE = new Set(['assets/js/consola.js']);

const DROP_CONSOLE = ['console.log', 'console.info', 'console.debug'];
const keepBang = /^!/; // terser: conserva /*! ... */

function terserOpts(dropConsole) {
  return {
    compress: { pure_funcs: dropConsole ? DROP_CONSOLE : [], passes: 1 },
    mangle: true,
    format: { comments: keepBang },
    sourceMap: false
  };
}

async function js(code, rel) {
  const out = await terser(code, terserOpts(!KEEP_CONSOLE.has(rel)));
  return out.code + '\n';
}

function css(code) {
  // restructure:false: solo quita espacios y comentarios, no reordena reglas.
  return csso(code, { comments: 'exclamation', restructure: false, sourceMap: false }).css + '\n';
}

async function html(code) {
  return htmlMinify(code, {
    removeComments: true,
    ignoreCustomComments: [/^!/],
    collapseWhitespace: true,
    conservativeCollapse: true, // deja un espacio donde había espacios: el texto se ve igual
    minifyCSS: { comments: 'exclamation', restructure: false },
    minifyJS: terserOpts(true),
    keepClosingSlash: true,
    decodeEntities: false
  });
}

function stripXmlLike(code) {
  // SVG y XML: comentarios fuera, salvo <!--! ... -->.
  return code.replace(/<!--(?!!)[\s\S]*?-->\s*/g, '');
}

function stripHashComments(code) {
  // .htaccess: líneas que empiezan con # y líneas en blanco fuera.
  return code.split('\n').filter((l) => l.trim() && !l.trim().startsWith('#')).join('\n') + '\n';
}

async function processFile(rel) {
  const src = path.join(ROOT, rel);
  const dst = path.join(OUT, rel);
  await fs.mkdir(path.dirname(dst), { recursive: true });
  const ext = path.extname(rel).toLowerCase();
  const base = path.basename(rel);
  if (ext === '.map') return; // nunca se publican sourcemaps
  let text;
  if (['.html', '.js', '.css', '.svg', '.xml'].includes(ext) || base === '.htaccess') {
    text = await fs.readFile(src, 'utf8');
  }
  if (ext === '.html') text = await html(text);
  else if (ext === '.js') text = await js(text, rel);
  else if (ext === '.css') text = css(text);
  else if (ext === '.svg' || ext === '.xml') text = stripXmlLike(text);
  else if (base === '.htaccess') text = stripHashComments(text);
  if (text !== undefined) await fs.writeFile(dst, text);
  else await fs.copyFile(src, dst);
}

async function walk(rel) {
  const abs = path.join(ROOT, rel);
  const st = await fs.stat(abs);
  if (!st.isDirectory()) return [rel];
  const names = await fs.readdir(abs);
  const lists = await Promise.all(
    names.filter((n) => n !== '.DS_Store').map((n) => walk(path.join(rel, n)))
  );
  return lists.flat();
}

await fs.rm(OUT, { recursive: true, force: true });
const files = (await Promise.all(PUBLIC.map(walk))).flat();
for (const f of files) await processFile(f.split(path.sep).join('/'));
console.log(`dist/ listo: ${files.length} archivos`);
