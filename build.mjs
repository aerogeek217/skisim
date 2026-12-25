import { build } from 'esbuild'; import fs from 'fs'; import zlib from 'zlib';
const dev = process.argv.includes('--dev'), entry = process.argv.find(a => a.startsWith('--entry='))?.slice(8) || 'src/main.js', out = process.argv.find(a => a.startsWith('--out='))?.slice(6) || 'dist/breckenridge.html';
const r = await build({ entryPoints: [entry], bundle: true, minify: !dev, format: 'iife', target: 'es2021', write: false, loader: { '.css': 'text', '.woff2': 'base64', '.webp': 'base64', '.mp3': 'base64' }, legalComments: 'none', plugins: [{ name: 'bin', setup(b) { b.onLoad({ filter: /\.bin$/ }, a => ({ contents: zlib.deflateRawSync(fs.readFileSync(a.path), { level: 9 }), loader: 'base64' })); } }], logLevel: 'error' });
let html = fs.readFileSync('src/index.html', 'utf8'); const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
html = html.replace('%%MTN%%', () => fs.readFileSync('data/pkg/breckenridge.mtn').toString('base64')).replace('%%JS%%', () => js);
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync(out, html); console.log(out, (html.length / 1048576).toFixed(1) + ' MB', 'code', (js.length / 1024 | 0) + ' KB');
