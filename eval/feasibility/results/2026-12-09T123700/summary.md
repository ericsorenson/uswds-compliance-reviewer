# Feasibility results (2026-12-09T123700)

| System | Rule-catchable recall | Judgment recall | Precision | False positives | Clean cases flagged | Errors | Median latency |
|---|---|---|---|---|---|---|---|
| axe-core | 2/12 (17%) | 0/8 (0%) | 67% | 1 | 0/3 | 0 | 0.14s |
| extension-rules | 7/12 (58%) | 0/8 (0%) | 100% | 0 | 0/3 | 0 | 0.08s |
| ollama:qwen3.5:4b | 9/12 (75%) | 4/8 (50%) | 57% | 10 | 2/3 | 2 | 1.71s |
| ollama:llama3.2:3b | 8/12 (67%) | 4/8 (50%) | 28% | 31 | 3/3 | 0 | 0.71s |
| ollama:qwen2.5-coder:3b | 1/12 (8%) | 1/8 (12%) | 33% | 4 | 0/3 | 0 | 0.15s |

## Per case

✓ caught the labeled issue · ✗ missed it · +id reported an issue that wasn't labeled

| Case | Expected | axe-core | extension-rules | ollama:qwen3.5:4b | ollama:llama3.2:3b | ollama:qwen2.5-coder:3b |
|---|---|---|---|---|---|---|
| r01-misspelled-button-class | unknown-usa-class | ✗ | ✓ | ✓ | ✓ | ✗ +button-wrong-element |
| r02-alert-missing-body | alert-missing-body | ✗ | ✓ | ✓ | ✗ +alert-missing-variant | ✗ |
| r03-alert-missing-variant | alert-missing-variant | ✗ | ✓ | ✓ | ✓ | ✗ |
| r04-accordion-div-toggle | accordion-button-not-button | ✗ +other | ✓ | ✓ | ✗ +accordion-missing-aria | ✗ |
| r05-accordion-missing-aria | accordion-missing-aria | ✗ | ✓ | ✓ | ✓ | ✗ |
| r06-button-on-div | button-wrong-element | ✗ | ✓ | ✓ +alert-for-static-content | ✓ +alert-missing-body +button-link-missing-href | ✗ +button-for-navigation |
| r07-button-link-no-href | button-link-missing-href | ✗ | ✓ | ✗ +button-wrong-element | ✗ +button-wrong-element | ✗ +button-for-navigation |
| r08-input-missing-label | form-input-missing-label | ✗ | ✗ | ✓ | ✓ +button-wrong-element | ✗ |
| r09-card-image-no-alt | image-missing-alt | ✓ | ✗ | ✗ +unknown-usa-class | ✓ +alert-missing-variant +alert-wrong-severity +card-missing-container +vague-link-text | ✗ |
| r10-skipped-heading | skipped-heading-level | ✓ | ✗ | ✓ | ✓ +alert-missing-body +alert-missing-variant +card-missing-container | ✗ |
| r11-card-missing-container | card-missing-container | ✗ | ✗ | ✗ +button-wrong-element | ✓ +alert-wrong-severity +button-for-navigation +link-for-action | ✗ |
| r12-hardcoded-color | hardcoded-color | ✗ | ✗ | ✓ | ✗ +button-wrong-element | ✓ |
| j01-success-in-error-alert | alert-wrong-severity | ✗ | ✗ | ✗ | ✗ +alert-missing-variant | ✗ |
| j02-alert-for-static-content | alert-for-static-content | ✗ | ✗ | ✗ +alert-missing-variant | ✗ +alert-missing-variant | ✗ |
| j03-button-for-navigation | button-for-navigation | ✗ | ✗ | ✓ +button-wrong-element | ✓ | ✗ |
| j04-link-for-action | link-for-action | ✗ | ✗ | ✓ +button-for-navigation | ✗ +button-for-navigation | ✗ +button-for-navigation |
| j05-accordion-hides-requirements | accordion-hides-critical-content | ✗ | ✗ | error: invalid output: Expecting ',' delimiter: line 6 column 140 (char 348) | ✗ +accordion-missing-aria +alert-missing-body +alert-missing-variant +button-link-missing-href +button-wrong-element +card-missing-container | ✗ |
| j06-step-indicator-mismatch | step-indicator-mismatch | ✗ | ✗ | error: invalid output: Expecting property name enclosed in double quotes: line 150 column 51 (char 7959) | ✓ +accordion-hides-critical-content | ✗ |
| j07-tag-as-filter | tag-used-as-control | ✗ | ✗ | ✓ | ✓ | ✓ |
| j08-vague-link-text | vague-link-text | ✗ | ✗ | ✓ | ✓ | ✗ |
| c01-correct-alert | (none) | - | - | +alert-missing-variant | +alert-missing-variant | - |
| c02-correct-accordion | (none) | - | - | +alert-missing-body +alert-missing-variant | +accordion-missing-aria | - |
| c03-correct-form | (none) | - | - | - | +button-wrong-element +form-input-missing-label | - |
