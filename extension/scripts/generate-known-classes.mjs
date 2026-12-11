// Builds src/rules/known-classes.json: every `usa-` class name USWDS defines, taken from
//  - the official stylesheet,
//  - class names the component JavaScript applies (e.g. `usa-character-count` is set by JS but never
//    styled directly), including names built from other constants
//    (`${IN_PAGE_NAV_CLASS}__link` → `usa-in-page-nav__link`), and
//  - class names in the official component templates and their example data (e.g.
//    `usa-summary-box__body` is part of the documented markup but has no CSS rule of its own).
// Rerun after upgrading @uswds/uswds (`npm run generate:classes` also rebuilds the deprecated list).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const uswdsRoot = fileURLToPath(new URL('../node_modules/@uswds/uswds/', import.meta.url));
const { version } = JSON.parse(readFileSync(join(uswdsRoot, 'package.json'), 'utf8'));

const classes = new Set();
const addAll = (text) => {
  // Skip partial names built from template variables (`usa-{{ variant }}`, `usa-${x}`,
  // `'usa-pagination__' ~ direction`), and file paths (`img/usa-icons/close.svg`,
  // `@components/usa-site-title/src/usa-site-title.twig`).
  const pattern = /(?<![/@.\w-])(usa-[a-zA-Z0-9_-]+)(?![{$\w/-]|\.(?:svg|png|twig|json|js|scss)\b)/g;
  for (const [, name] of text.matchAll(pattern)) {
    if (!/[-_]$/.test(name)) classes.add(name);
  }
};

const css = readFileSync(join(uswdsRoot, 'dist/css/uswds.css'), 'utf8');
for (const [, name] of css.matchAll(/\.(usa-[a-zA-Z0-9_-]+)/g)) classes.add(name);

/** Resolves `const X = \`${PREFIX}-foo\`` style constants (PREFIX is "usa") and returns their values. */
function jsClassNames(js) {
  const constants = new Map([['PREFIX', 'usa']]);
  const definitions = [...js.matchAll(/const\s+([A-Z][A-Z0-9_]*)\s*=\s*(`[^`]*`|"[^"]*"|'[^']*')/g)].map(
    ([, name, value]) => [name, value.slice(1, -1)],
  );
  // Constants can refer to earlier ones; resolve until nothing changes.
  for (let changed = true; changed; ) {
    changed = false;
    for (const [name, raw] of definitions) {
      if (constants.has(name)) continue;
      const refs = [...raw.matchAll(/\$\{([A-Z][A-Z0-9_]*)\}/g)].map(([, ref]) => ref);
      if (refs.every((ref) => constants.has(ref))) {
        constants.set(
          name,
          raw.replace(/\$\{([A-Z][A-Z0-9_]*)\}/g, (_, ref) => constants.get(ref)),
        );
        changed = true;
      }
    }
  }
  return [...constants.values()].join(' ');
}

/** Every file under `dir` (recursively) whose name passes `keep`. */
function filesUnder(dir, keep) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && keep(entry.name))
    .map((entry) => join(entry.parentPath, entry.name));
}

const packagesDir = join(uswdsRoot, 'packages');
for (const pkg of readdirSync(packagesDir)) {
  const srcDir = join(packagesDir, pkg, 'src');
  let files;
  try {
    files = filesUnder(srcDir, () => true);
  } catch {
    continue;
  }
  for (const file of files) {
    if (file.includes('/test/')) continue; // test fixtures aren't documented markup
    const text = readFileSync(file, 'utf8');
    if (file.endsWith('/index.js')) addAll(jsClassNames(text));
    // Templates and the example data that fills them (`src/content/*.json`).
    if (file.endsWith('.twig') || (file.includes('/content/') && file.endsWith('.json'))) addAll(text);
  }
}

const output = { uswdsVersion: version, classes: [...classes].sort() };
writeFileSync(new URL('../src/rules/known-classes.json', import.meta.url), `${JSON.stringify(output, null, 2)}\n`);
console.log(`Wrote ${classes.size} classes from USWDS ${version}`);
