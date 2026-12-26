import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

export function listFilesRecursively(dir, predicate) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFilesRecursively(full, predicate));
    else if (predicate(entry.name)) out.push(full);
  }
  return out;
}

export function checkSyntax(files) {
  const failures = [];
  for (const file of files) {
    try {
      execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    } catch (error) {
      failures.push({ file, message: String(error.stderr || error.message).trim() });
    }
  }
  return failures;
}

// Every id referenced from JavaScript via $('...') or getElementById('...') must exist in index.html.
export function findMissingDomIds(html, jsSources) {
  const defined = new Set([...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1]));
  const referenced = new Set();
  for (const js of jsSources) {
    for (const match of js.matchAll(/\$\('([^']+)'\)/g)) referenced.add(match[1]);
    for (const match of js.matchAll(/getElementById\('([^']+)'\)/g)) referenced.add(match[1]);
  }
  return [...referenced].filter((id) => !defined.has(id)).sort();
}

// Every CSS custom property used via var(--name) or themeVar('--name') must be defined in styles.css.
export function findUndefinedCssTokens(css, jsSources) {
  const defined = new Set([...css.matchAll(/--([a-z0-9-]+)\s*:/g)].map((match) => match[1]));
  const used = new Set([...css.matchAll(/var\(--([a-z0-9-]+)\)/g)].map((match) => match[1]));
  for (const js of jsSources) {
    for (const match of js.matchAll(/themeVar\('--([a-z0-9-]+)'\)/g)) used.add(match[1]);
  }
  return [...used].filter((name) => !defined.has(name)).sort();
}

export function runChecks() {
  const jsFiles = listFilesRecursively(root, (name) => name.endsWith('.js') || name.endsWith('.mjs'));
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  // Only the browser runtime files reference DOM ids and CSS tokens; tests and this script are excluded.
  const runtimeJsFiles = [
    join(root, 'app.js'),
    ...listFilesRecursively(join(root, 'src'), (name) => name.endsWith('.js'))
  ];
  const jsSources = runtimeJsFiles.map((file) => readFileSync(file, 'utf8'));
  const syntaxFailures = checkSyntax(jsFiles);
  const missingIds = findMissingDomIds(html, jsSources);
  const undefinedTokens = findUndefinedCssTokens(css, jsSources);
  return { jsFiles, syntaxFailures, missingIds, undefinedTokens };
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const { jsFiles, syntaxFailures, missingIds, undefinedTokens } = runChecks();
  let failed = false;
  console.log(`Syntax check (node --check) on ${jsFiles.length} JavaScript files`);
  for (const failure of syntaxFailures) {
    failed = true;
    console.log(`FAIL syntax: ${failure.file}\n${failure.message}`);
  }
  if (syntaxFailures.length === 0) console.log('PASS all JavaScript files parse');
  if (missingIds.length) {
    failed = true;
    console.log(`FAIL DOM ids referenced in JavaScript but missing from index.html: ${missingIds.join(', ')}`);
  } else {
    console.log('PASS every DOM id referenced in JavaScript exists in index.html');
  }
  if (undefinedTokens.length) {
    failed = true;
    console.log(`FAIL CSS tokens used but never defined: ${undefinedTokens.join(', ')}`);
  } else {
    console.log('PASS every CSS token used is defined');
  }
  if (failed) process.exit(1);
  console.log('check: all checks passed');
}
