# Real-world alerts

Alerts extracted from the survey snapshots (`uv run alerts`). Sites are split once for the whole project
(seed `uswds-eval-2026-12-11`, shares {'test': 0.4, 'dev': 0.2, 'train': 0.4}), stratified on whether a site has alerts.
This summary has counts only, so test-split content isn't exposed while iterating.

| Split | USWDS sites | Sites with alerts | Alerts | Site alerts | Hidden | Shared across sites | Usable |
|---|---|---|---|---|---|---|---|
| test | 35 | 13 | 22 | 2 | 13 | 10 | 14 |
| dev | 18 | 7 | 8 | 1 | 4 | 4 | 5 |
| train | 34 | 13 | 32 | 1 | 11 | 10 | 33 |

*Hidden*: in a hidden container (e.g. a form's error template). *Shared across sites*: the same text on
two or more sites (boilerplate such as a feedback widget); only training uses those, so the same
template can't appear in both training and test data. *Usable*: alerts left for the split's purpose.

## Usable alerts by type (from the class)

| Type | test | dev | train |
|---|---|---|---|
| info | 6 | 4 | 13 |
| warning | 4 | 1 | 5 |
| error | 2 | 0 | 6 |
| success | 2 | 0 | 8 |
| (none) | 0 | 0 | 1 |
