import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
// Everything (code, styles, fonts) goes into one index.html that opens by double-click.
mkdirSync('dist', { recursive: true });
const run = async (entry) => (await esbuild.build({ entryPoints: [entry], bundle: true, minify: true, write: false, format: 'iife', loader: { '.woff2': 'dataurl' }, outdir: 'x', target: 'es2021' })).outputFiles;
export async function make(entry, html, out) {
  const f = await run(entry), js = f.find(x => x.path.endsWith('.js')).text, css = f.find(x => x.path.endsWith('.css'))?.text || '';
  writeFileSync(out, readFileSync(html, 'utf8').replace('<!--css-->', () => `<style>${css}</style>`).replace('<!--js-->', () => `<script>${js.replaceAll('</script', '<\\/script')}</script>`));
}
if (process.argv[2] === 'lab') await make('src/lab.js', 'src/lab.html', 'dist/lab.html');
else if (process.argv[2] === 'shoot') await make('src/royal/shoot.js', 'src/royal/index.html', 'node_modules/.shoot.html');
else if (process.argv[2] === 'royal') await make('src/royal/main.js', 'src/royal/index.html', 'royal.html');
else await make('src/main.js', 'src/index.html', 'index.html');
console.log('built');
