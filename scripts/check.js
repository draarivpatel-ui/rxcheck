#!/usr/bin/env node
// RxCheck pre-submission check script
// Validates: syntax, zero external runtime URLs, .nojekyll presence

import { readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { join, extname, relative } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, '..');

let errors = [];
let warnings = [];
let checksPassed = 0;

function pass(msg) {
  checksPassed++;
  console.log(`  PASS: ${msg}`);
}

function fail(msg) {
  errors.push(msg);
  console.log(`  FAIL: ${msg}`);
}

function warn(msg) {
  warnings.push(msg);
  console.log(`  WARN: ${msg}`);
}

// Recursively collect files
function collectFiles(dir, base = dir) {
  const files = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      if (entry === 'node_modules' || entry === '.git') continue;
      files.push(...collectFiles(full, base));
    } else {
      files.push(full);
    }
  }
  return files;
}

console.log('\n=== RxCheck Pre-Submission Checks ===\n');

// === Check 1: .nojekyll exists ===
console.log('1. GitHub Pages / Zero-Config Checks');
const nojekyllPath = join(ROOT, '.nojekyll');
if (existsSync(nojekyllPath)) {
  const content = readFileSync(nojekyllPath);
  if (content.length === 0) {
    pass('.nojekyll exists and is 0 bytes');
  } else {
    fail('.nojekyll exists but is not 0 bytes');
  }
} else {
  fail('.nojekyll is missing');
}

// === Check 2: Syntax check all JS files ===
console.log('\n2. JavaScript Syntax Checks');
const jsFiles = collectFiles(ROOT).filter((f) => extname(f) === '.js');
for (const file of jsFiles) {
  const rel = relative(ROOT, file);
  try {
    execSync(`node --check "${file}"`, { stdio: 'pipe' });
    pass(`${rel} - syntax OK`);
  } catch (e) {
    const stderr = e.stderr ? e.stderr.toString() : e.message;
    fail(`${rel} - syntax error: ${stderr.split('\n')[0]}`);
  }
}

// === Check 3: Zero external runtime URLs ===
console.log('\n3. Zero External Runtime URL Check');
const runtimeFiles = collectFiles(ROOT).filter((f) => {
  const ext = extname(f);
  return ['.html', '.css', '.js', '.json'].includes(ext) &&
    !f.includes('node_modules') &&
    !f.includes('.git') &&
    !f.includes('tests') &&
    !f.includes('scripts') &&
    !f.endsWith('DEVPOST_SUBMISSION_PACK.md') &&
    !f.endsWith('README.md');
});

const EXTERNAL_URL_PATTERNS = [
  /https?:\/\/(?!localhost|127\.0\.0\.1|www\.w3\.org|aariv\.xyz|github\.com\/draarivpatel-ui)/gi,
  /cdn\./gi,
  /unpkg\./gi,
  /jsdelivr\./gi,
  /cdnjs\./gi,
  /googleapis\./gi,
  /gstatic\./gi,
];

// Allowed URLs (documentation, SVG namespaces, etc.)
const ALLOWED_URLS = [
  'http://www.w3.org/2000/svg',
  'http://www.w3.org/1999/xhtml',
  'https://aariv.xyz/rxcheck/',
  'https://github.com/draarivpatel-ui/rxcheck',
  'https://localhost',
  'http://localhost',
];

let externalUrlFound = false;
for (const file of runtimeFiles) {
  const rel = relative(ROOT, file);
  const content = readFileSync(file, 'utf-8');

  for (const pattern of EXTERNAL_URL_PATTERNS) {
    const matches = content.match(pattern);
    if (matches) {
      for (const match of matches) {
        const isAllowed = ALLOWED_URLS.some((allowed) => match.includes(allowed) || allowed.includes(match.replace(/[^a-zA-Z0-9.:/]/g, '')));
        // Check context - skip comments and documentation
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].includes(match)) {
            const line = lines[i].trim();
            // Skip comments, documentation references
            if (line.startsWith('//') || line.startsWith('*') || line.startsWith('<!--')) continue;
            if (line.includes('github.com/draarivpatel-ui')) continue;
            if (line.includes('aariv.xyz')) continue;
            if (line.includes('w3.org')) continue;
            if (match.includes('w3.org')) continue;

            // Check if it's in a src/href/fetch/import context (actual runtime loading)
            const isRuntimeLoad = /src=|href=|fetch\(|import\(|@import|url\(|src\s*:|href\s*:/.test(line);
            if (isRuntimeLoad) {
              fail(`${rel}:${i + 1} - external runtime URL: ${match}`);
              externalUrlFound = true;
            }
          }
        }
      }
    }
  }
}

if (!externalUrlFound) {
  pass('No external runtime URLs found in HTML/CSS/JS');
}

// === Check 4: Required files exist ===
console.log('\n4. Required Files Check');
const requiredFiles = [
  'index.html',
  'LICENSE',
  'sw.js',
  'manifest.json',
  'package.json',
  'README.md',
  'src/data/medications.js',
  'src/data/presets.js',
  'src/engine/interactions.js',
  'src/engine/scheduler.js',
  'src/ui/app.js',
  'src/ui/styles.css',
];

for (const file of requiredFiles) {
  if (existsSync(join(ROOT, file))) {
    pass(`${file} exists`);
  } else {
    fail(`${file} is missing`);
  }
}

// === Check 5: Medication count >= 40 ===
console.log('\n5. Medication Database Check');
try {
  const medContent = readFileSync(join(ROOT, 'src/data/medications.js'), 'utf-8');
  const idMatches = medContent.match(/id:\s*['"][a-z0-9-]+['"]/g) || [];
  const count = idMatches.length;
  if (count >= 40) {
    pass(`Medication database has ${count} entries (>= 40 required)`);
  } else {
    fail(`Medication database has only ${count} entries (40 required)`);
  }
} catch (e) {
  fail(`Could not read medications.js: ${e.message}`);
}

// === Check 6: No en/em dashes in docs or source ===
console.log('\n6. Documentation & Punctuation Format Check');
const docFiles = ['README.md', 'DEVPOST_SUBMISSION_PACK.md', 'index.html', 'LICENSE'];
for (const doc of docFiles) {
  const docPath = join(ROOT, doc);
  if (existsSync(docPath)) {
    const content = readFileSync(docPath, 'utf-8');
    if (content.includes('\u2013') || content.includes('\u2014')) {
      fail(`${doc} contains en/em dashes`);
    } else {
      pass(`${doc} - no en/em dashes`);
    }
    if (content.includes('/' + 'Users/')) {
      fail(`${doc} contains local user paths`);
    } else {
      pass(`${doc} - no local user paths`);
    }
  }
}

// === Summary ===
console.log('\n=== Summary ===');
console.log(`Checks passed: ${checksPassed}`);
console.log(`Warnings: ${warnings.length}`);
console.log(`Errors: ${errors.length}`);

if (errors.length > 0) {
  console.log('\nErrors:');
  errors.forEach((e) => console.log(`  - ${e}`));
  process.exit(1);
} else {
  console.log('\nAll checks passed!');
  process.exit(0);
}
