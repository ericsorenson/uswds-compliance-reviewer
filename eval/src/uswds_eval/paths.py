"""Locations of shared files. The harness reads build output and packages from ../extension."""

from pathlib import Path

EVAL_DIR = Path(__file__).resolve().parents[2]
REPO_DIR = EVAL_DIR.parent
EXTENSION_DIR = REPO_DIR / "extension"

TAXONOMY = EVAL_DIR / "taxonomy.json"
# Teacher-written examples and their judgments (gitignored items, committed summaries).
GENERATED_DIR = EVAL_DIR / "generated"
# Scored runs of each system under test, cited in docs/DECISIONS.md.
BASELINES_DIR = EVAL_DIR / "baselines"
USWDS_CSS = EXTENSION_DIR / "node_modules/@uswds/uswds/dist/css/uswds.min.css"
AXE_JS = EXTENSION_DIR / "node_modules/axe-core/axe.min.js"
# Built by `npm run build` in extension/.
SCANNER_JS = EXTENSION_DIR / ".output/chrome-mv3/content-scripts/scanner.js"
