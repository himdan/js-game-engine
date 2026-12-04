import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const include = ['src', 'examples', 'docs', 'README.md', 'package.json'];

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else if (entry.isFile()) {
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(from, to);
    }
  }
}

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

for (const target of include) {
  const from = path.join(root, target);
  const to = path.join(dist, target);
  if (!fs.existsSync(from)) throw new Error(`Missing build input: ${target}`);
  const stat = fs.statSync(from);
  if (stat.isDirectory()) copyDir(from, to);
  else fs.copyFileSync(from, to);
}

console.log('build ok');