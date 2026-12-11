# Real-world alerts

Alerts extracted from the survey snapshots (`uv run alerts`). Sites are split once for the whole project
(seed `uswds-eval-2026-12-11`, shares {'test': 0.4, 'dev': 0.2, 'train': 0.4}), stratified on whether a site has alerts.
This summary has counts only, so test-split content isn't exposed while iterating.

| Split | USWDS sites | Sites with alerts | Alerts | Site alerts | Hidden | Shared across sites | Usable |
|---|---|---|---|---|---|---|---|
| test | 35 | 13 | 44 | 2 | 14 | 10 | 36 |
| dev | 18 | 7 | 19 | 1 | 4 | 4 | 16 |
| train | 34 | 13 | 180 | 1 | 11 | 148 | 181 |

*Hidden*: in a hidden container (e.g. a form's error template). *Shared across sites*: the same text on
two or more sites (boilerplate such as a feedback widget); only training uses those, so the same
template can't appear in both training and test data. *Usable*: alerts left for the split's purpose.

## Usable alerts by type (from the class)

| Type | test | dev | train |
|---|---|---|---|
| info | 22 | 14 | 72 |
| warning | 7 | 2 | 66 |
| error | 2 | 0 | 24 |
| success | 2 | 0 | 18 |
| (none) | 3 | 0 | 1 |
