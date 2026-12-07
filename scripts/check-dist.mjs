// Revisa dist/ antes de publicar. Falla (exit 1) si encuentra:
// - comentarios en HTML/JS/CSS/SVG/XML/.htaccess que no sean bromas marcadas con "!"
// - sourcemaps o referencias sourceMappingURL
// - console.log/info/debug fuera de consola.js
// - archivos que no deberían publicarse (.env, .git, .md, package.json, scripts...)
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const problems = [];

async function walk(dir) {
  const out = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

// Quita cadenas y regex simples de JS para no confundir "/*" dentro de un texto con un comentario.
function jsWithoutStrings(code) {
  return code.replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g, '""');
}

for (const file of await walk(OUT)) {
  const rel = path.relative(OUT, file).split(path.sep).join('/');
  const ext = path.extname(rel).toLowerCase();
  const base = path.basename(rel);

  if (ext === '.map') problems.push(`${rel}: sourcemap publicado`);
  if (/(^|\/)\.(git|env)|\.(md|log|bak|sql)$|(^|\/)(package(-lock)?\.json|node_modules|scripts)(\/|$)/.test(rel)) {
    problems.push(`${rel}: no debería publicarse`);
  }

  if (!['.html', '.js', '.css', '.svg', '.xml'].includes(ext) && base !== '.htaccess') continue;
  const text = await fs.readFile(file, 'utf8');

  if (/sourceMappingURL/.test(text)) problems.push(`${rel}: referencia a sourcemap`);

  if (['.html', '.svg', '.xml'].includes(ext)) {
    for (const m of text.matchAll(/<!--(?!!)/g)) problems.push(`${rel}: comentario HTML en ${m.index}`);
  }
  if (ext === '.js' || ext === '.css' || ext === '.html') {
    const code = ext === '.js' ? jsWithoutStrings(text) : text;
    for (const m of code.matchAll(/\/\*(?!!)/g)) problems.push(`${rel}: comentario /* */ en ${m.index}`);
  }
  if (ext === '.js' || ext === '.html') {
    if (rel !== 'assets/js/consola.js' && /console\.(log|info|debug)\s*\(/.test(text)) {
      problems.push(`${rel}: console.log/info/debug`);
    }
  }
  if (base === '.htaccess' && /^\s*#/m.test(text)) problems.push(`${rel}: comentario #`);
}

if (problems.length) {
  console.error('dist/ no pasa la revisión:\n- ' + problems.join('\n- '));
  process.exit(1);
}
console.log('dist/ pasa la revisión: sin comentarios (salvo bromas con !), sin sourcemaps, sin console.log/info/debug.');
