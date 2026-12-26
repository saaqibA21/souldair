// Re-bake the royal menu pictures after changing a dish model:
//   node build.mjs shoot, then node bake.mjs, then open http://127.0.0.1:4174 once.
import http from 'node:http';
import fs from 'node:fs';

http.createServer((q, r) => {
  if (q.method === 'POST') {
    let b = '';
    q.on('data', d => b += d).on('end', () => {
      const n = Object.keys(JSON.parse(b)).length;
      fs.writeFileSync('src/royal/thumbs.json', b);
      r.end('ok'); console.log('saved', n);
      setTimeout(() => process.exit(), 300);
    });
  } else { r.setHeader('content-type', 'text/html'); r.end(fs.readFileSync('node_modules/.shoot.html')); }
}).listen(4174, '127.0.0.1');
setTimeout(() => process.exit(1), 100000);
