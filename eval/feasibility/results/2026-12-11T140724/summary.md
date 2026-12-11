# Feasibility results (2026-12-11T140724)

| System | Rule-catchable recall | Judgment recall | Precision | False positives | Clean cases flagged | Errors | Median latency |
|---|---|---|---|---|---|---|---|
| axe-core | 2/12 (17%) | 0/8 (0%) | 67% | 1 | 0/3 | 0 | 0.14s |
| extension-rules | 12/12 (100%) | 0/8 (0%) | 100% | 0 | 0/3 | 0 | 0.14s |

## Per case

✓ caught the labeled issue · ✗ missed it · +id reported an issue that wasn't labeled

| Case | Expected | axe-core | extension-rules |
|---|---|---|---|
| r01-misspelled-button-class | unknown-usa-class | ✗ | ✓ |
| r02-alert-missing-body | alert-missing-body | ✗ | ✓ |
| r03-alert-missing-variant | alert-missing-variant | ✗ | ✓ |
| r04-accordion-div-toggle | accordion-button-not-button | ✗ +other | ✓ |
| r05-accordion-missing-aria | accordion-missing-aria | ✗ | ✓ |
| r06-button-on-div | button-wrong-element | ✗ | ✓ |
| r07-button-link-no-href | button-link-missing-href | ✗ | ✓ |
| r08-input-missing-label | form-input-missing-label | ✗ | ✓ |
| r09-card-image-no-alt | image-missing-alt | ✓ | ✓ |
| r10-skipped-heading | skipped-heading-level | ✓ | ✓ |
| r11-card-missing-container | card-missing-container | ✗ | ✓ |
| r12-hardcoded-color | hardcoded-color | ✗ | ✓ |
| j01-success-in-error-alert | alert-wrong-severity | ✗ | ✗ |
| j02-alert-for-static-content | alert-for-static-content | ✗ | ✗ |
| j03-button-for-navigation | button-for-navigation | ✗ | ✗ |
| j04-link-for-action | link-for-action | ✗ | ✗ |
| j05-accordion-hides-requirements | accordion-hides-critical-content | ✗ | ✗ |
| j06-step-indicator-mismatch | step-indicator-mismatch | ✗ | ✗ |
| j07-tag-as-filter | tag-used-as-control | ✗ | ✗ |
| j08-vague-link-text | vague-link-text | ✗ | ✗ |
| c01-correct-alert | (none) | - | - |
| c02-correct-accordion | (none) | - | - |
| c03-correct-form | (none) | - | - |
