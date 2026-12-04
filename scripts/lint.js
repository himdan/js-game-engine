import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const jsRoots = ['src', 'tests', 'scripts', 'examples'];
const textRoots = ['src', 'tests', 'scripts', 'examples', 'docs', 'specs', 'README.md', 'package.json', 'compose.yaml', 'Dockerfile', '.dockerignore', '.gitignore', '.github', '.specify', 'roadmap.md'];

function walk(target, files = []) {
  const full = path.resolve(root, target);
  if (!fs.existsSync(full)) return files;
  const stat = fs.statSync(full);
  if (stat.isFile()) {
    files.push(full);
    return files;
  }
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    walk(path.join(target, entry.name), files);
  }
  return files;
}

function rel(file) {
  return path.relative(root, file).replaceAll(path.sep, '/');
}

const failures = [];

for (const target of jsRoots) {
  for (const file of walk(target)) {
    if (!file.endsWith('.js')) continue;
    try {
      execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    } catch (error) {
      failures.push(`${rel(file)}: syntax check failed\n${String(error.stderr ?? error.message).trim()}`);
    }
  }
}

for (const target of textRoots) {
  for (const file of walk(target)) {
    if (fs.statSync(file).isDirectory()) continue;
    const text = fs.readFileSync(file, 'utf8');
    const lines = text.split(/\r?\n/);
    lines.forEach((line, index) => {
      if (/[ \t]+$/.test(line)) {
        failures.push(`${rel(file)}:${index + 1}: trailing whitespace`);
      }
    });
  }
}

const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
if (Object.keys(pkg.dependencies ?? {}).length !== 0) {
  failures.push('package.json: runtime dependencies must be empty');
}

if (failures.length > 0) {
  console.error('Lint failed:\n' + failures.join('\n'));
  process.exit(1);
}

console.log('lint ok');