// Builds src/rules/known-classes.json: every `usa-` class name USWDS defines, taken from
//  - the official stylesheet,
//  - class names the component JavaScript applies (e.g. `usa-character-count` is set by JS
//    but never styled directly), and
//  - class names used in the official component Twig templates (e.g. `usa-summary-box__body`
//    is part of the documented markup but has no CSS rule of its own).
// Rerun after upgrading @uswds/uswds.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const uswdsRoot = fileURLToPath(new URL('../node_modules/@uswds/uswds/', import.meta.url));
const { version } = JSON.parse(readFileSync(join(uswdsRoot, 'package.json'), 'utf8'));

const classes = new Set();

const css = readFileSync(join(uswdsRoot, 'dist/css/uswds.css'), 'utf8');
for (const [, name] of css.matchAll(/\.(usa-[a-zA-Z0-9_-]+)/g)) classes.add(name);

// Component JS builds class names as `${PREFIX}-accordion__button`; PREFIX is "usa".
const packagesDir = join(uswdsRoot, 'packages');
for (const pkg of readdirSync(packagesDir)) {
  const srcDir = join(packagesDir, pkg, 'src');
  if (!existsSync(srcDir)) continue;

  const source = join(srcDir, 'index.js');
  if (existsSync(source)) {
    const js = readFileSync(source, 'utf8');
    for (const [, rest] of js.matchAll(/\$\{PREFIX\}-([a-zA-Z0-9_-]+)(?![a-zA-Z0-9_-]*\$\{)/g)) {
      if (!rest.endsWith('-')) classes.add(`usa-${rest}`);
    }
  }

  for (const file of readdirSync(srcDir).filter((f) => f.endsWith('.twig'))) {
    const twig = readFileSync(join(srcDir, file), 'utf8');
    // Skip partial names built from Twig variables, like `usa-{{ variant }}`.
    for (const [, name] of twig.matchAll(/(usa-[a-zA-Z0-9_-]+)(?!\{)/g)) {
      if (!name.endsWith('-')) classes.add(name);
    }
  }
}

const output = { uswdsVersion: version, classes: [...classes].sort() };
writeFileSync(
  new URL('../src/rules/known-classes.json', import.meta.url),
  JSON.stringify(output, null, 2) + '\n',
);
console.log(`Wrote ${classes.size} classes from USWDS ${version}`);
