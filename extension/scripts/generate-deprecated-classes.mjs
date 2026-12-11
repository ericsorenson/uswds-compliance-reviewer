// Builds src/rules/deprecated-classes.json: `usa-` classes that existed in USWDS 1.x or 2.x but are
// not USWDS 3 classes, each with its replacement where USWDS documents one.
//  - Which classes existed: every `usa-` class in the last 1.x and 2.x stylesheets and component
//    templates (npm aliases `uswds-v1` and `uswds-v2` in devDependencies), minus the USWDS 3 classes in
//    known-classes.json. Templates matter: some documented markup classes had no CSS rule
//    (e.g. `usa-banner-guidance-gov` in 1.x).
//  - Replacements: the official v1 → v2 migration table from the USWDS website source
//    (_data/migration.yml), pinned to the same commit the eval's guidance comes from.
// Run `npm run generate:classes` first (this reads known-classes.json), and rerun both after upgrading.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const SITE_COMMIT = 'af13d80f071c3d897bee422f51954d9d7d156474'; // same as eval/src/uswds_eval/guidance.py
const MIGRATION_URL = `https://raw.githubusercontent.com/uswds/uswds-site/${SITE_COMMIT}/_data/migration.yml`;
const MIGRATION_PAGE = 'https://designsystem.digital.gov/documentation/migration/';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const known = new Set(JSON.parse(read('../src/rules/known-classes.json')).classes);

function classesIn(css) {
  return new Set([...css.matchAll(/\.(usa-[a-zA-Z0-9_-]+)/g)].map(([, name]) => name));
}
const version = (pkg) => JSON.parse(read(`../node_modules/${pkg}/package.json`)).version;
/** `usa-` classes in a package's Nunjucks component templates (same filtering as generate-known-classes). */
function templateClasses(pkg) {
  const dir = fileURLToPath(new URL(`../node_modules/${pkg}/src/components`, import.meta.url));
  const names = new Set();
  const pattern = /(?<![/@.\w-])(usa-[a-zA-Z0-9_-]+)(?![{$\w/-]|\.(?:svg|png|njk|twig|json|js|scss)\b)/g;
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.njk')) continue;
    const text = readFileSync(join(entry.parentPath, entry.name), 'utf8');
    for (const [, name] of text.matchAll(pattern)) if (!/[-_]$/.test(name)) names.add(name);
  }
  return names;
}
const union = (a, b) => new Set([...a, ...b]);
const v1 = union(classesIn(read('../node_modules/uswds-v1/dist/css/uswds.css')), templateClasses('uswds-v1'));
const v2 = union(classesIn(read('../node_modules/uswds-v2/dist/css/uswds.css')), templateClasses('uswds-v2'));

// v1 → v2 replacements, for rows whose v1 side is a single class (".usa-button-big").
const response = await fetch(MIGRATION_URL);
if (!response.ok) throw new Error(`Fetching ${MIGRATION_URL} failed: ${response.status}`);
const migration = parse(await response.text());
const replacements = new Map();
for (const [section, rows] of Object.entries(migration)) {
  if (!Array.isArray(rows)) continue;
  for (const row of rows) {
    const from = String(row.v1 ?? '').trim();
    const match = /^\.(usa-[a-zA-Z0-9_-]+)$/.exec(from);
    if (!match) continue;
    const to = String(row.v2 ?? '').trim();
    replacements.set(match[1], { to: row.deprecated || to === 'deprecated' ? null : to, section });
  }
}

const classes = {};
for (const name of [...new Set([...v1, ...v2])].sort()) {
  if (known.has(name)) continue;
  const entry = { removedIn: v2.has(name) ? '3.0' : '2.0' };
  const replacement = replacements.get(name);
  if (replacement?.to && replacement.to !== `.${name}`) {
    entry.replacement = replacement.to;
    // A v2 replacement can itself be gone in v3 (e.g. usa-button--disabled): say so.
    const stale = [...replacement.to.matchAll(/\.(usa-[a-zA-Z0-9_-]+)/g)]
      .map(([, c]) => c)
      .filter((c) => !known.has(c));
    if (stale.length) entry.replacementNotInV3 = stale;
  } else if (replacement) {
    // USWDS lists it as removed with no replacement, or maps it to itself (kept in 2.0, removed in 3.0).
    entry.replacement = null;
  }
  classes[name] = entry;
}

const output = {
  sources: {
    v1: `uswds@${version('uswds-v1')} dist/css/uswds.css`,
    v2: `uswds@${version('uswds-v2')} dist/css/uswds.css`,
    migration: `${MIGRATION_URL} (${MIGRATION_PAGE})`,
  },
  classes,
};
writeFileSync(new URL('../src/rules/deprecated-classes.json', import.meta.url), `${JSON.stringify(output, null, 2)}\n`);
const withReplacement = Object.values(classes).filter((c) => c.replacement).length;
console.log(
  `Wrote ${Object.keys(classes).length} deprecated classes (${withReplacement} with a documented replacement)`,
);
