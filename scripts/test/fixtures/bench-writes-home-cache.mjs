// Fixture for workbench-cleanup.mjs: does what fontconfig and Chrome do inside a bench, as the test user. It makes a
// cache folder under HOME that only that user can write, with a file in it, and exits 0.
import fs from 'node:fs';
import path from 'node:path';
const d = path.join(process.env.HOME, '.cache', 'fontconfig');
fs.mkdirSync(d, { recursive: true, mode: 0o755 });
fs.writeFileSync(path.join(d, 'cache-9'), 'x', { mode: 0o644 });
fs.chmodSync(path.join(process.env.HOME, '.cache'), 0o755); fs.chmodSync(d, 0o755);
console.log('wrote', d);
