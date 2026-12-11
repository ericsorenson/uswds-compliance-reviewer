# Guidance classification (draft)

Source: uswds-site @ `af13d80`. Item groups, notes and proposed rules are a draft by Claude Code (Dec 11, 2026) and have not been reviewed item by item. The judgment issue list was reviewed by the student on Dec 11: the 8 existing and 9 proposed issues are kept; the 10 low-priority proposals are dropped.

Classified 245 of 561 guidance items (components: accordion, alert, site-alert, button, link, card, summary-box, tag, step-indicator, modal, breadcrumb, search, text-input, select, checkbox, radio-buttons).

| Group | Meaning | Items |
|---|---|---|
| `judgment` | Judgment, visible in one component snippet: the model's job | 73 |
| `code` | Checkable by code: the rules' job (extension rules or axe) | 65 |
| `page` | Needs the whole page or site: out of scope for snippet review | 30 |
| `not-checkable` | Not checkable from markup (visual design, research, process) | 77 |

## Judgment issues (the model's job)

| Name | Status | Guidance items |
|---|---|---|
| `alert-for-destructive-confirmation` | dropped (low priority) | `alert/when-to-consider-something-else/2` |
| `breadcrumb-misused` | dropped (low priority) | `breadcrumb/when-to-consider-something-else/4` |
| `button-variant-mismatch` | dropped (low priority) | `button/usability/1`, `button/usability/2` |
| `card-group-repetitive` | dropped (low priority) | `card/usability/3` |
| `checkbox-label-unclear` | dropped (low priority) | `checkbox/usability/3`, `checkbox/usability/4` |
| `disabled-without-explanation` | dropped (low priority) | `button/accessibility/4` |
| `jump-link-unlabeled` | dropped (low priority) | `link/usability-should/12` |
| `options-not-ordered` | dropped (low priority) | `checkbox/usability/7`, `radio-buttons/usability/6` |
| `split-number-input` | dropped (low priority) | `text-input/accessibility/3` |
| `step-indicator-misused` | dropped (low priority) | `step-indicator/when-to-use/1`, `step-indicator/when-to-consider-something-else/2` |
| `accordion-hides-critical-content` | existing | `accordion/when-to-use/1`, `accordion/when-to-consider-something-else/1` |
| `alert-wrong-severity` | existing | `alert/accessibility/2` |
| `link-for-action` | existing | `button/accessibility/3` |
| `step-indicator-mismatch` | existing | `step-indicator/usability/5` |
| `tag-used-as-control` | existing | `tag/when-to-consider-something-else/1` |
| `vague-link-text` | existing | `link/usability-should/3`, `link/usability-should/9`, `link/usability-should-not/3` |
| `button-for-navigation` | existing, gray area | `button/when-to-use/1`, `button/when-to-consider-something-else/1` |
| `alert-for-static-content` | existing, weakly grounded | `alert/when-to-use/1`, `alert/when-to-use/2` |
| `accordion-too-little-content` | new (kept) | `accordion/when-to-use/2`, `accordion/when-to-consider-something-else/2` |
| `alert-message-unhelpful` | new (kept) | `alert/usability/2`, `alert/usability/3`, `alert/usability/4` |
| `alert-type-not-in-text` | new (kept) | `alert/usability/1`, `alert/accessibility/1` |
| `button-label-unclear` | new (kept) | `accordion/accessibility/2`, `button/usability/7`, `button/usability/8`, `modal/usability/3` |
| `card-misused` | new (kept) | `card/when-to-use/1`, `card/when-to-consider-something-else/1`, `card/when-to-consider-something-else/2`, `card/when-to-consider-something-else/3`, `card/when-to-consider-something-else/4`, `card/usability/2` |
| `modal-misused` | new (kept) | `modal/when-to-use/1`, `modal/when-to-use/2`, `modal/when-to-use/3`, `modal/when-to-consider-something-else/1`, `modal/when-to-consider-something-else/2`, `modal/when-to-consider-something-else/3`, `modal/usability/7` |
| `site-alert-misused` | new (kept) | `site-alert/when-to-use/1`, `site-alert/when-to-consider-something-else/1`, `site-alert/when-to-consider-something-else/2` |
| `summary-box-misused` | new (kept) | `summary-box/when-to-use/1`, `summary-box/when-to-use/2`, `summary-box/when-to-consider-something-else/1`, `summary-box/when-to-consider-something-else/4` |
| `wrong-form-control` | new (kept) | `checkbox/when-to-use/1`, `checkbox/when-to-use/2`, `checkbox/when-to-consider-something-else/1`, `radio-buttons/when-to-use/1`, `radio-buttons/when-to-consider-something-else/1`, `radio-buttons/when-to-consider-something-else/3`, `select/when-to-consider-something-else/4`, `text-input/when-to-use/1`, `text-input/when-to-use/2`, `text-input/when-to-use/3`, `text-input/when-to-consider-something-else/1`, `text-input/usability/1` |

## Rules (code's job)

| Name | Status | Guidance items |
|---|---|---|
| `accordion-button-not-button` | existing | `accordion/usability/1`, `accordion/accessibility/1` |
| `accordion-missing-aria` | existing | `accordion/accessibility/3` |
| `button-link-missing-href` | existing | `button/implementation/3` |
| `button-wrong-element` | existing | `button/accessibility/2` |
| `deprecated-uswds-class` | existing | `button/implementation/2` |
| `duplicate-id` | existing | `accordion/accessibility/4`, `modal/implementation/1` |
| `form-input-missing-label` | existing | `checkbox/usability/1`, `checkbox/accessibility/4`, `radio-buttons/usability/1`, `radio-buttons/accessibility/3`, `search/usability/6`, `select/accessibility/2` |
| `skipped-heading-level` | existing | `card/accessibility/2`, `step-indicator/accessibility/1` |
| `alert-hidden` | proposed | `alert/accessibility/3`, `site-alert/accessibility/1` |
| `alert-role-mismatch` | proposed | `alert/accessibility/4` |
| `breadcrumb-home-not-text` | proposed | `breadcrumb/usability/3` |
| `breadcrumb-structure` | proposed | `breadcrumb/accessibility/1`, `breadcrumb/accessibility/3`, `breadcrumb/accessibility/4`, `breadcrumb/accessibility/5` |
| `button-label-case` | proposed | `button/usability/6` |
| `button-missing-type` | proposed | `button/implementation/1` |
| `card-group-not-list` | proposed | `card/accessibility/1` |
| `card-media-order` | proposed | `card/accessibility/3` |
| `card-not-actionable` | proposed | `card/usability/1` |
| `choice-group-missing-fieldset` | proposed | `checkbox/accessibility/2`, `radio-buttons/accessibility/2` |
| `contact-link-hidden` | proposed | `link/usability-should/13`, `link/usability-should/14` |
| `disabled-link` | proposed | `button/implementation/4` |
| `duplicate-link-text` | proposed | `link/usability-should-not/4` |
| `external-link-missing-noreferrer` | proposed | `link/usability-should/8` |
| `external-link-unmarked` | proposed | `link/usability-should/1` |
| `file-link-missing-type` | proposed | `link/usability-should/11` |
| `mixed-tile-variants` | proposed | `checkbox/usability/6`, `radio-buttons/usability/5` |
| `modal-close-not-last` | proposed | `modal/accessibility/3` |
| `modal-complex-content` | proposed | `modal/usability/4` |
| `modal-missing-label` | proposed | `modal/accessibility/1` |
| `modal-opener-missing-attrs` | proposed | `modal/implementation/2`, `modal/implementation/3` |
| `placeholder-used` | proposed | `text-input/usability/4`, `text-input/accessibility/2` |
| `search-structure` | proposed | `search/usability/7`, `search/accessibility/2` |
| `select-multiple` | proposed | `select/when-to-consider-something-else/3` |
| `select-option-count` | proposed | `select/when-to-use/1`, `select/when-to-consider-something-else/1`, `select/when-to-consider-something-else/2` |
| `site-alert-missing-label` | proposed | `site-alert/accessibility/2` |
| `site-alert-stacked` | proposed | `site-alert/usability/2` |
| `step-indicator-as-navigation` | proposed | `step-indicator/when-to-use/2` |
| `step-indicator-long-labels` | proposed | `step-indicator/usability/2` |
| `step-indicator-missing-heading` | proposed | `step-indicator/usability/4` |
| `step-indicator-missing-sr-status` | proposed | `step-indicator/accessibility/2`, `step-indicator/accessibility/4` |
| `step-indicator-no-current` | proposed | `step-indicator/usability/1`, `step-indicator/accessibility/3` |
| `step-indicator-too-few-steps` | proposed | `step-indicator/when-to-consider-something-else/3` |
| `summary-box-too-long` | proposed | `summary-box/when-to-consider-something-else/3` |
| `tag-mixed-interactive` | proposed | `tag/usability/3` |

## accordion

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [when-to-use/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/when-to-use.md) | **If users will only need a few specific pieces of content within a page** | `judgment` | `accordion-hides-critical-content` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-use/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/when-to-use.md) | **If you have only a small space to display a lot of content** | `judgment` | `accordion-too-little-content` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-consider-something-else/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/when-to-consider-something-else.md) | **If users need to see most or all of the information on a page** | `judgment` | `accordion-hides-critical-content` | Content users need to read in full (eligibility, deadlines, required steps) collapsed by default. |
| [when-to-consider-something-else/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/when-to-consider-something-else.md) | **If there is not enough content to warrant condensing** | `judgment` | `accordion-too-little-content` | One or two short panels that would fit as plain text. |
| [usability/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/usability.md) | **Make the entire header selectable** | `code` | `accordion-button-not-button` | The USWDS button markup makes the whole header clickable; a non-button header breaks this. |
| [usability/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/usability.md) | **Give interactive elements enough space** | `not-checkable` |  | Spacing depends on rendered layout and device. |
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/accessibility.md) | **Code header areas in the accordion as buttons** | `code` | `accordion-button-not-button` | Existing extension rule. |
| [accessibility/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/accessibility.md) | **Use meaningful expansion button labels** | `judgment` | `button-label-unclear` | Accordion headers are buttons; a vague label like "Click here" or "More" is the same problem as a vague button label. |
| [accessibility/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/accessibility.md) | **Use aria-controls to associate an accordion button with its related content** | `code` | `accordion-missing-aria` | Existing extension rule. |
| [accessibility/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/accessibility.md) | **Use unique ids** | `code` | `duplicate-id` | axe already checks duplicate ids. |
| [accessibility/5](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/accessibility.md) | **Accordions use javascript to set the hidden values of their content areas** | `not-checkable` |  | USWDS JavaScript sets `hidden` anyway, so the rendered page can't show whether the author set it by hand. |
| [accessibility/6](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/accessibility.md) | **You do not need to add text alternatives for the collapsed and expanded accordion states** | `not-checkable` |  | Says what you don't need to do; nothing to flag. |
| [implementation/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/implementation.md) | **Multiselectable accordion groups** | `not-checkable` |  | Implementation option. |
| [implementation/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/implementation.md) | **Default an accordion button to open** | `not-checkable` |  | Implementation option. |
| [implementation/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/implementation.md) | **Accordion icon position** | `not-checkable` |  | Implementation option. |
| [implementation/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/accordion/guidance/implementation.md) | **Set icon position** | `not-checkable` |  | Implementation option. |

## alert

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [when-to-use/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/alert/guidance/when-to-use.md) | **System status messages** | `judgment` | `alert-for-static-content` | Positive case: describes correct use. Source for clean examples, not a finding. Note: USWDS lists only status and validation messages as uses. Informational alerts holding ordinary page content are common on real sites, so expect many gray areas (label `acceptable` unless clearly wrong). |
| [when-to-use/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/alert/guidance/when-to-use.md) | **Validation messages** | `judgment` | `alert-for-static-content` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-consider-something-else/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/alert/guidance/when-to-consider-something-else.md) | **Long forms** | `page` |  | Needs the whole form to see whether inline validation exists. |
| [when-to-consider-something-else/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/alert/guidance/when-to-consider-something-else.md) | **Destructive actions** | `judgment` | `alert-for-destructive-confirmation` | An alert asking "Are you sure you want to delete…?" where a confirmation modal belongs. |
| [usability/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/alert/guidance/usability.md) | **Create short and clear alert titles** | `judgment` | `alert-type-not-in-text` | Heading should name the alert type. Heading length (one line) is visual. |
| [usability/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/alert/guidance/usability.md) | **Consider next steps** | `judgment` | `alert-message-unhelpful` | Error alert that doesn't say what to do next. |
| [usability/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/alert/guidance/usability.md) | **Be polite** | `judgment` | `alert-message-unhelpful` | Error message that blames the user. |
| [usability/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/alert/guidance/usability.md) | **Alerts are an opportunity** | `judgment` | `alert-message-unhelpful` | Weak on its own; supporting citation. |
| [usability/5](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/alert/guidance/usability.md) | **Don’t overdo it** | `page` |  | Counting alerts needs the whole page. |
| [usability/6](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/alert/guidance/usability.md) | **Allow a user to dismiss a notification whenever appropriate** | `not-checkable` |  | USWDS is still building dismissible alerts. |
| [usability/7](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/alert/guidance/usability.md) | **Understand the user’s context** | `page` |  | Needs the user's goal and page context. |
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/alert/guidance/accessibility.md) | **Start the alert’s text with a word describing the alert type** | `judgment` | `alert-type-not-in-text` | First word should name the type ("Error:", "Warning", "Announcement"), so color isn't the only signal. |
| [accessibility/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/alert/guidance/accessibility.md) | **Use the appropriate alert type** | `judgment` | `alert-wrong-severity` | Defines all five types. Core judgment issue. |
| [accessibility/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/alert/guidance/accessibility.md) | **Don’t visually hide alert messages and then make them visible when they are needed** | `code` | `alert-hidden` | Alert present but hidden (display:none, sr-only). Careful: a dismissed alert can be legitimately hidden. |
| [accessibility/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/alert/guidance/accessibility.md) | **Use the proper ARIA role** | `code` | `alert-role-mismatch` | Variant → expected role is a lookup (error/emergency → alert, success → status, info/warning → region + label). Whether the variant itself is right is alert-wrong-severity. |

## site-alert

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [when-to-use/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/site-alert/guidance/when-to-use.md) | **Critical system notifications** | `judgment` | `site-alert-misused` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-use/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/site-alert/guidance/when-to-use.md) | **Messages that should be displayed on every page** | `page` |  | Needs several pages. |
| [when-to-consider-something-else/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/site-alert/guidance/when-to-consider-something-else.md) | **Responding to user actions** | `judgment` | `site-alert-misused` | A site alert used for a form error or success message. |
| [when-to-consider-something-else/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/site-alert/guidance/when-to-consider-something-else.md) | **Validating form input** | `judgment` | `site-alert-misused` |  |
| [usability/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/site-alert/guidance/usability.md) | **Place prominently** | `page` |  | Position on the page. |
| [usability/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/site-alert/guidance/usability.md) | **Avoid stacking multiple site alerts** | `code` | `site-alert-stacked` | More than one usa-site-alert. |
| [usability/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/site-alert/guidance/usability.md) | **Avoid overwhelming use of color** | `not-checkable` |  | Color choice. |
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/site-alert/guidance/accessibility.md) | **Don’t visually hide alert messages and then make them visible when they are needed** | `code` | `alert-hidden` |  |
| [accessibility/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/site-alert/guidance/accessibility.md) | **Include a descriptive ARIA label** | `code` | `site-alert-missing-label` | aria-label or aria-labelledby on .usa-site-alert. |
| [accessibility/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/site-alert/guidance/accessibility.md) | **Add an ARIA role to dynamically-updated site alerts** | `not-checkable` |  | Needs to know whether content updates mid-session. |

## button

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [when-to-use/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/when-to-use.md) | **Important actions** | `judgment` | `button-for-navigation` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-consider-something-else/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/when-to-consider-something-else.md) | **Linking between a site’s pages** | `judgment` | `button-for-navigation` | Gray area to settle in labeling: implementation/3 explicitly allows button styling on links, so a link styled as a button is not automatically wrong. Clear case: a <button> with JavaScript navigation. |
| [when-to-consider-something-else/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/when-to-consider-something-else.md) | **If the action is less popular or less important** | `page` |  | Needs the relative importance of the page's actions. |
| [usability/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/usability.md) | **Use standard buttons for actions that go a next step** | `judgment` | `button-variant-mismatch` | Next-step action styled as outline, or vice versa. |
| [usability/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/usability.md) | **Use outline buttons for actions that happen on the current page** | `judgment` | `button-variant-mismatch` |  |
| [usability/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/usability.md) | **Give an important action a distinctive style** | `page` |  | Needs all the buttons on the page. |
| [usability/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/usability.md) | **Make sure buttons look selectable** | `not-checkable` |  | Hover and active states are CSS. |
| [usability/5](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/usability.md) | **Avoid using too many buttons on a page** | `page` |  | Counting needs the whole page. |
| [usability/6](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/usability.md) | **Use sentence-case capitalization for button labels** | `code` | `button-label-case` | Title Case or ALL CAPS labels. Heuristic, so a warning. |
| [usability/7](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/usability.md) | **Keep button text short** | `judgment` | `button-label-unclear` | Long or vague labels ("Submit", "Click here", "OK"). |
| [usability/8](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/usability.md) | **Lead with a verb** | `judgment` | `button-label-unclear` | "Complaint filing" vs. "File a complaint". Needs language understanding, so not a rule. |
| [usability/9](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/usability.md) | **Icons can be helpful** | `not-checkable` |  | Optional suggestion. |
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/accessibility.md) | **Buttons should display a visible focus state when users tab to them** | `not-checkable` |  | Focus style is CSS. |
| [accessibility/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/accessibility.md) | **Use standard markup** | `code` | `button-wrong-element` | Existing extension rule. |
| [accessibility/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/accessibility.md) | **Screen readers handle buttons and links differently** | `judgment` | `link-for-action` | A link (href="#" or javascript:) that performs an on-page action. |
| [accessibility/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/accessibility.md) | **Keep unavailable actions understandable** | `judgment` | `disabled-without-explanation` | Disabled button with no visible reason or way to enable it. |
| [implementation/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/implementation.md) | **Always set the type attribute** | `code` | `button-missing-type` | Button outside a form with no type. Low value: the default only matters inside a form. |
| [implementation/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/implementation.md) | **Use the disabled or aria-disabled attributes to turn on disabled button styles** | `code` | `deprecated-uswds-class` | v1/v2 used a `usa-button-disabled` class; v3 uses the attributes. |
| [implementation/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/implementation.md) | **Add button styles to links** | `code` | `button-link-missing-href` | Confirms <a class="usa-button" href> is valid USWDS. |
| [implementation/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/button/guidance/implementation.md) | **Disabled styles do not replace disabled behavior** | `code` | `disabled-link` | `disabled` on an <a> does nothing. |

## link

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/accessibility.md) | **Allow keyboard navigation of links** | `not-checkable` |  | Keyboard behavior; native links already comply. |
| [accessibility/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/accessibility.md) | **Link hover state should be visible on focus** | `not-checkable` |  | Hover and focus are CSS. |
| [research-findings/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/research-findings.md) | **Qualitative comparison A/B test of external link indicator:** | `not-checkable` |  | Research write-up. |
| [usability-should/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should.md) | **Clearly identify external links** | `code` | `external-link-unmarked` | External href with no icon or text indicator. Only meaningful if the site uses indicators (usability-should/7). |
| [usability-should/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should.md) | **Notify users about non-federal links** | `page` |  | Needs a list of federal domains and a site-level policy. |
| [usability-should/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should.md) | **Use unique, meaningful link text** | `judgment` | `vague-link-text` | Core judgment issue. |
| [usability-should/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should.md) | **Simplify link placement in body text** | `not-checkable` |  | Editorial readability. |
| [usability-should/5](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should.md) | **Link directly to the most relevant page** | `not-checkable` |  | Needs the destination page. |
| [usability-should/6](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should.md) | **Indicate nonpublic links that require authentication** | `not-checkable` |  | Needs to know which links require login. |
| [usability-should/7](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should.md) | **If you use an external link indicator, use it consistently for all external text links** | `page` |  | Consistency across the site. |
| [usability-should/8](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should.md) | **Use rel="noreferrer" property on external links** | `code` | `external-link-missing-noreferrer` |  |
| [usability-should/9](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should.md) | **Provide text context for external links** | `judgment` | `vague-link-text` | Short external links without context. |
| [usability-should/10](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should.md) | **Add a non-endorsement statement to your site** | `page` |  | Site-level policy page. |
| [usability-should/11](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should.md) | **Indicate file type and size for links to non-HTML content** | `code` | `file-link-missing-type` | Link to .pdf/.docx etc. whose text doesn't give format and size. |
| [usability-should/12](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should.md) | **Identify jump links in body text** | `judgment` | `jump-link-unlabeled` | In-page link in body text that doesn't say it jumps ("see below"). |
| [usability-should/13](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should.md) | **Write out email and phone links** | `code` | `contact-link-hidden` | mailto:/tel: link whose text hides the address or number. |
| [usability-should/14](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should.md) | **Encode email and phone links** | `code` | `contact-link-hidden` | Plain-text email or phone number that isn't linked. |
| [usability-should/15](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should.md) | **Check with your IT security department regarding email link best practices** | `not-checkable` |  | Organizational advice. |
| [usability-should-not/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should-not.md) | **Don’t rely on only color to distinguish links** | `not-checkable` |  | Underline and color are CSS. |
| [usability-should-not/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should-not.md) | **Don't block external links with disruptive notifications** | `page` |  | Behavior on click; see modal/usability/7 for the markup side. |
| [usability-should-not/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should-not.md) | **Don’t use generic link text** | `judgment` | `vague-link-text` | "Click here", "Read more". |
| [usability-should-not/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/link/guidance/usability-should-not.md) | **Don’t use the same link text for different URLs on the same page** | `code` | `duplicate-link-text` | Same text, different URLs. Needs the whole page to be complete, but works within a snippet. |

## card

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [when-to-use/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/when-to-use.md) | **Collections of related content** | `judgment` | `card-misused` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-consider-something-else/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/when-to-consider-something-else.md) | **Tabular data** | `judgment` | `card-misused` | Cards used as table rows. |
| [when-to-consider-something-else/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/when-to-consider-something-else.md) | **Simple calls to action** | `judgment` | `card-misused` | A card that's just a call to action; a button belongs. |
| [when-to-consider-something-else/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/when-to-consider-something-else.md) | **Standalone content** | `judgment` | `card-misused` | A single standalone card. |
| [when-to-consider-something-else/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/when-to-consider-something-else.md) | **Sequential, continuous text** | `judgment` | `card-misused` | Cards meant to be read in order, like paragraphs. |
| [usability/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/usability.md) | **Make cards actionable** | `code` | `card-not-actionable` | Card with no link or button inside. |
| [usability/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/usability.md) | **Don't use the card component only for decoration** | `judgment` | `card-misused` | usa-card used just to get a border. |
| [usability/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/usability.md) | **Include non-redundant content** | `judgment` | `card-group-repetitive` | Same image or text repeated across the cards in a group. |
| [usability/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/usability.md) | **Make sure images are properly sized** | `not-checkable` |  | Image sizing is visual. |
| [usability/5](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/usability.md) | **Use simple styling** | `not-checkable` |  | Visual styling. |
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/accessibility.md) | **Use unordered lists and list items** | `code` | `card-group-not-list` | usa-card-group should be a ul with li cards. |
| [accessibility/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/accessibility.md) | **Use the appropriate heading level for your page** | `code` | `skipped-heading-level` | axe heading-order. |
| [accessibility/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/accessibility.md) | **Use CSS to order the media element** | `code` | `card-media-order` | Media should follow the header in source order. |
| [implementation/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/implementation.md) | **Control card size and layout with USWDS utilities** | `not-checkable` |  | Implementation option. |
| [implementation/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/implementation.md) | **Control image aspect ratio with the add-aspect utility** | `not-checkable` |  | Implementation option. |
| [implementation/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/card/guidance/implementation.md) | **Style cards with utilities** | `not-checkable` |  | Implementation option. |

## summary-box

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [when-to-use/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/summary-box/guidance/when-to-use.md) | **Summarize dense content** | `judgment` | `summary-box-misused` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-use/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/summary-box/guidance/when-to-use.md) | **Highlight a short, actionable list** | `judgment` | `summary-box-misused` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-consider-something-else/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/summary-box/guidance/when-to-consider-something-else.md) | **Internal page navigation** | `judgment` | `summary-box-misused` | Summary box used as a table of contents. |
| [when-to-consider-something-else/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/summary-box/guidance/when-to-consider-something-else.md) | **Your page is short** | `page` |  | Needs the page length. |
| [when-to-consider-something-else/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/summary-box/guidance/when-to-consider-something-else.md) | **Your list needs more detail** | `code` | `summary-box-too-long` | More than five bullets or bullets over 20 words. |
| [when-to-consider-something-else/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/summary-box/guidance/when-to-consider-something-else.md) | **Alerts or callouts** | `judgment` | `summary-box-misused` | Announcing something new (alert territory) instead of summarizing the page. |
| [usability/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/summary-box/guidance/usability.md) | **Select, split, and sequence to prioritize critical information** | `not-checkable` |  | Editorial. |
| [usability/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/summary-box/guidance/usability.md) | **Link to more information** | `page` |  | Needs the rest of the page. |
| [usability/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/summary-box/guidance/usability.md) | **Use smooth scrolling** | `not-checkable` |  | Behavior. |
| [usability/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/summary-box/guidance/usability.md) | **Give the user a way to get back** | `page` |  | Needs the rest of the page. |
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/summary-box/guidance/accessibility.md) | **Write for your audience** | `not-checkable` |  | Reading level; possible later as a readability score, out of scope now. |

## tag

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [when-to-use/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/tag/guidance/when-to-use.md) | **To draw attention to new, important content** | `judgment` |  | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-use/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/tag/guidance/when-to-use.md) | **To filter results with one or more tags** | `judgment` |  | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-use/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/tag/guidance/when-to-use.md) | **To indicate the number of new or unread items within a container** | `judgment` |  | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-consider-something-else/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/tag/guidance/when-to-consider-something-else.md) | **Confusion with buttons** | `judgment` | `tag-used-as-control` | Tags next to buttons, or tags that look clickable. |
| [when-to-consider-something-else/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/tag/guidance/when-to-consider-something-else.md) | **New or updated content** | `not-checkable` |  | Alternative design suggestion. |
| [when-to-consider-something-else/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/tag/guidance/when-to-consider-something-else.md) | **When users already expect content to be updated frequently** | `page` |  | Depends on the site. |
| [usability/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/tag/guidance/usability.md) | **Users frequently confuse tags as buttons** | `not-checkable` |  | Process advice. |
| [usability/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/tag/guidance/usability.md) | **If your tags aren’t interactive, disable hover, focus, and active styles** | `not-checkable` |  | Hover styles are CSS. |
| [usability/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/tag/guidance/usability.md) | **Don’t mix interactive and static tags** | `code` | `tag-mixed-interactive` | Some usa-tag elements in links or buttons and others not. |
| [usability/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/tag/guidance/usability.md) | **Don’t overdo it** | `page` |  | Counting needs the whole page. |
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/tag/guidance/accessibility.md) | **Use ARIA live regions to highlight dynamically loaded content** | `not-checkable` |  | Needs to know whether content loads dynamically. |

## step-indicator

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [when-to-use/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/when-to-use.md) | **Multiple steps and screens** | `judgment` | `step-indicator-misused` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-use/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/when-to-use.md) | **Linear progression** | `code` | `step-indicator-as-navigation` | Links inside the step indicator. |
| [when-to-consider-something-else/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/when-to-consider-something-else.md) | **Long forms with conditional logic** | `not-checkable` |  | Needs the form's logic. |
| [when-to-consider-something-else/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/when-to-consider-something-else.md) | **Nonlinear progression** | `judgment` | `step-indicator-misused` | Steps that can be done in any order. |
| [when-to-consider-something-else/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/when-to-consider-something-else.md) | **Very short forms** | `code` | `step-indicator-too-few-steps` | Fewer than three segments. |
| [usability/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/usability.md) | **Indicate where a user is in the process** | `code` | `step-indicator-no-current` | No current segment. |
| [usability/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/usability.md) | **Use short or single-word labels** | `code` | `step-indicator-long-labels` | Word count. Low value. |
| [usability/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/usability.md) | **Provide navigation separately** | `page` |  | Back/next navigation is elsewhere on the page. |
| [usability/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/usability.md) | **Place a heading directly below the step indicator** | `code` | `step-indicator-missing-heading` | usa-step-indicator__header missing. |
| [usability/5](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/usability.md) | **Display step and total left of the heading** | `judgment` | `step-indicator-mismatch` | Heading ("Step 2 of 4: Income") disagrees with the segments (current step, total, label). |
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/accessibility.md) | **Use semantic heading levels** | `code` | `skipped-heading-level` |  |
| [accessibility/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/accessibility.md) | **Use visually hidden text on labels** | `code` | `step-indicator-missing-sr-status` | Hidden "completed"/"not completed" text on labels. |
| [accessibility/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/accessibility.md) | **Indicate the current step** | `code` | `step-indicator-no-current` | aria-current on the current step. |
| [accessibility/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/accessibility.md) | **Hide unlabeled segments** | `code` | `step-indicator-missing-sr-status` | aria-hidden on unlabeled segments. Low value. |
| [implementation/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/implementation.md) | **Use counters to reinforce step progression** | `not-checkable` |  | Design option. |
| [implementation/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/implementation.md) | **Omit labels with verbose content** | `not-checkable` |  | Design option. |
| [implementation/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/implementation.md) | **Use the centered variant with centered content and headings** | `not-checkable` |  | Depends on page alignment. |
| [implementation/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/implementation.md) | **Center the heading with utilities** | `not-checkable` |  | Design option. |
| [implementation/5](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/implementation.md) | **Centered counters need narrower gaps and a thinner segment** | `not-checkable` |  | Visual tuning. |
| [implementation/6](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/implementation.md) | **Pending text should use gray** | `not-checkable` |  | Color. |
| [implementation/7](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/implementation.md) | **Pending segments can use gray or complete family** | `not-checkable` |  | Color. |
| [implementation/8](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/implementation.md) | **The current color can be a contrast color** | `not-checkable` |  | Color. |
| [implementation/9](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/implementation.md) | **Thicker segments use wider counter gaps** | `not-checkable` |  | Visual tuning. |
| [implementation/10](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/step-indicator/guidance/implementation.md) | **Avoid wide counter gaps** | `not-checkable` |  | Visual tuning. |

## modal

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [when-to-use/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/when-to-use.md) | **Confirmation** | `judgment` | `modal-misused` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-use/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/when-to-use.md) | **Acknowledgement before continuing** | `judgment` | `modal-misused` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-use/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/when-to-use.md) | **Explanatory content without disrupting a process** | `judgment` | `modal-misused` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-consider-something-else/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/when-to-consider-something-else.md) | **Every time!** | `judgment` | `modal-misused` | Weak on its own; supporting citation. |
| [when-to-consider-something-else/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/when-to-consider-something-else.md) | **Multi-step process** | `judgment` | `modal-misused` | A multi-step form inside a modal. |
| [when-to-consider-something-else/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/when-to-consider-something-else.md) | **Error, success, or warning messages** | `judgment` | `modal-misused` | A success or error message shown in a modal. |
| [usability/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/usability.md) | **Users should trigger modals** | `page` |  | Whether it opens automatically is behavior. |
| [usability/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/usability.md) | **Choose the modal size that fits your content** | `not-checkable` |  | Size is visual. |
| [usability/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/usability.md) | **Use clear header and button text** | `judgment` | `button-label-unclear` | Modal buttons like "Yes" / "No" instead of "Delete application" / "Keep application". |
| [usability/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/usability.md) | **Limit in-modal interactions** | `code` | `modal-complex-content` | Accordions or form fields inside usa-modal. |
| [usability/5](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/usability.md) | **Consider what happens when the modal is dismissed** | `not-checkable` |  | Behavior on dismiss. |
| [usability/6](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/usability.md) | **Avoid long content that requires scrolling** | `not-checkable` |  | Length is visual. |
| [usability/7](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/usability.md) | **Don't roadblock external links with a modal window or dialog box** | `judgment` | `modal-misused` | "You are leaving this site" exit modal before external links. Common on .gov sites. |
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/accessibility.md) | **Label the modal with its heading** | `code` | `modal-missing-label` | aria-labelledby pointing to the modal heading. |
| [accessibility/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/accessibility.md) | **Share more context with aria-describedby** | `not-checkable` |  | Optional. |
| [accessibility/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/accessibility.md) | **Include the “X” close button at the end of the modal code** | `code` | `modal-close-not-last` | Close button should be last in source order. |
| [accessibility/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/accessibility.md) | **Ensure keyboard focus is trapped inside the modal** | `not-checkable` |  | Focus trapping is behavior. |
| [implementation/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/implementation.md) | **Use unique ids** | `code` | `duplicate-id` | axe already checks duplicate ids. |
| [implementation/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/implementation.md) | **Openers** | `code` | `modal-opener-missing-attrs` | Openers need data-open-modal and aria-controls. |
| [implementation/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/implementation.md) | **Closers** | `code` | `modal-opener-missing-attrs` | Closers should be buttons with data-close-modal. |
| [implementation/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/modal/guidance/implementation.md) | **Disabling close when an action is required** | `not-checkable` |  | Whether a choice is required depends on the application. |

## breadcrumb

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [when-to-use/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/when-to-use.md) | **When orientation matters** | `page` |  | Depends on site structure. |
| [when-to-use/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/when-to-use.md) | **To facilitate navigation** | `page` |  | Depends on site structure. |
| [when-to-consider-something-else/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/when-to-consider-something-else.md) | **Simple sites** | `page` |  | Depends on site depth. |
| [when-to-consider-something-else/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/when-to-consider-something-else.md) | **Landing pages** | `page` |  | Needs to know the page is a landing page. |
| [when-to-consider-something-else/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/when-to-consider-something-else.md) | **Redundant side navigation** | `page` |  | Needs the rest of the page's navigation. |
| [when-to-consider-something-else/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/when-to-consider-something-else.md) | **Step-by-step processes** | `judgment` | `breadcrumb-misused` | Breadcrumb listing steps of a process ("Step 1 › Step 2") instead of a hierarchy. |
| [usability/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/usability.md) | **Consider alternatives to wrapping** | `not-checkable` |  | Visual / responsive behavior. |
| [usability/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/usability.md) | **Use complete page titles** | `page` |  | Needs the page title. |
| [usability/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/usability.md) | **Start with the word “Home”** | `code` | `breadcrumb-home-not-text` | First item should be the word "Home", not an icon. |
| [usability/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/usability.md) | **Consider size of tap targets on small widths** | `not-checkable` |  | Visual / responsive behavior. |
| [usability/5](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/usability.md) | **Optimize for search engines** | `page` |  | Structured data lives elsewhere on the page. |
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/accessibility.md) | **Use the nav element** | `code` | `breadcrumb-structure` | nav, ol/li, aria-label, aria-current: all structural. |
| [accessibility/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/accessibility.md) | **Treat separators as text when it comes to contrast** | `not-checkable` |  | Color contrast of separators (CSS). |
| [accessibility/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/accessibility.md) | **Use ordered lists and list items** | `code` | `breadcrumb-structure` |  |
| [accessibility/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/accessibility.md) | **Use ARIA markup for additional context** | `code` | `breadcrumb-structure` |  |
| [accessibility/5](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/breadcrumb/guidance/accessibility.md) | **Hide separators from screen readers** | `code` | `breadcrumb-structure` | Text separators ("/", ">") inside the links are read aloud. |

## search

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [when-to-use/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/search/guidance/when-to-use.md) | **Use site search** | `page` |  | Site-level. |
| [when-to-consider-something-else/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/search/guidance/when-to-consider-something-else.md) | **Very small sites** | `page` |  | Site-level. |
| [usability/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/search/guidance/usability.md) | **Make the input at least 27 characters wide** | `not-checkable` |  | Width is CSS. |
| [usability/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/search/guidance/usability.md) | **The magnifying glass icon is effective** | `not-checkable` |  | Icon choice. |
| [usability/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/search/guidance/usability.md) | **Search terms should persist into search results** | `not-checkable` |  | Behavior on the results page. |
| [usability/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/search/guidance/usability.md) | **Use a full search box on the home page** | `page` |  | Needs to know it's the home page. |
| [usability/5](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/search/guidance/usability.md) | **Don’t offer advanced search as the default** | `page` |  | Site-level. |
| [usability/6](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/search/guidance/usability.md) | **Use a label even if it’s visually hidden** | `code` | `form-input-missing-label` |  |
| [usability/7](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/search/guidance/usability.md) | **The search button should be a submit button** | `code` | `search-structure` | Search button should be type="submit". |
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/search/guidance/accessibility.md) | **Customize form controls accessibly** | `not-checkable` |  | General reminder. |
| [accessibility/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/search/guidance/accessibility.md) | **Include the word “Search” in the button** | `code` | `search-structure` | Button must contain the word "Search" (visible or sr-only). |

## text-input

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [when-to-use/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/text-input/guidance/when-to-use.md) | **Unpredictable or freeform responses** | `judgment` | `wrong-form-control` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-use/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/text-input/guidance/when-to-use.md) | **Input simplicity** | `judgment` | `wrong-form-control` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-use/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/text-input/guidance/when-to-use.md) | **Pasted content** | `judgment` | `wrong-form-control` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-consider-something-else/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/text-input/guidance/when-to-consider-something-else.md) | **Predetermined input options** | `judgment` | `wrong-form-control` | Free text where a fixed set of answers exists (state, yes/no). |
| [usability/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/text-input/guidance/usability.md) | **Use fields appropriate to the length of the input** | `judgment` | `wrong-form-control` | Single-line input for a long answer (textarea belongs), or a width class that doesn't fit the expected answer. |
| [usability/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/text-input/guidance/usability.md) | **Consider the mobile context** | `not-checkable` |  | Mobile context. |
| [usability/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/text-input/guidance/usability.md) | **Wait to validate** | `not-checkable` |  | Validation timing is behavior. |
| [usability/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/text-input/guidance/usability.md) | **Avoid placeholder text** | `code` | `placeholder-used` | Placeholder text on an input. |
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/text-input/guidance/accessibility.md) | **Customize form controls accessibly** | `not-checkable` |  | General reminder. |
| [accessibility/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/text-input/guidance/accessibility.md) | **Avoid placeholder text** | `code` | `placeholder-used` |  |
| [accessibility/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/text-input/guidance/accessibility.md) | **Avoid splitting numbers** | `judgment` | `split-number-input` | Phone or SSN split into several inputs. Needs to understand that the parts form one number. |
| [accessibility/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/text-input/guidance/accessibility.md) | **Choose disabled or read-only behavior deliberately** | `not-checkable` |  | Depends on intent. |
| [accessibility/5](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/text-input/guidance/accessibility.md) | **Do not rely on aria-disabled alone** | `not-checkable` |  | Depends on application behavior. |

## select

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [when-to-use/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/select/guidance/when-to-use.md) | **Use sparingly** | `code` | `select-option-count` | Fewer than ~7 options → radios; more than ~15 → combo box. Countable, so a rule warning. |
| [when-to-consider-something-else/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/select/guidance/when-to-consider-something-else.md) | **Fewer than seven options** | `code` | `select-option-count` |  |
| [when-to-consider-something-else/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/select/guidance/when-to-consider-something-else.md) | **More than 15 options** | `code` | `select-option-count` |  |
| [when-to-consider-something-else/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/select/guidance/when-to-consider-something-else.md) | **Multi-select** | `code` | `select-multiple` | select[multiple]. |
| [when-to-consider-something-else/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/select/guidance/when-to-consider-something-else.md) | **Site navigation** | `judgment` | `wrong-form-control` | A select used as site navigation (jump menu). |
| [usability/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/select/guidance/usability.md) | **Make sure to test** | `not-checkable` |  | Process advice. |
| [usability/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/select/guidance/usability.md) | **Avoid dependent options** | `not-checkable` |  | Behavior. |
| [usability/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/select/guidance/usability.md) | **Use a good default** | `not-checkable` |  | Needs data about users. |
| [usability/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/select/guidance/usability.md) | **Avoid auto-submission** | `not-checkable` |  | JavaScript behavior. |
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/select/guidance/accessibility.md) | **Customize form controls accessibly** | `not-checkable` |  | General reminder. |
| [accessibility/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/select/guidance/accessibility.md) | **Always use a label** | `code` | `form-input-missing-label` | Including "default option as the only label". |
| [accessibility/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/select/guidance/accessibility.md) | **Avoid auto-submission** | `not-checkable` |  | JavaScript behavior. |

## checkbox

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [when-to-use/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/checkbox/guidance/when-to-use.md) | **To display multiple answers** | `judgment` | `wrong-form-control` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-use/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/checkbox/guidance/when-to-use.md) | **To allow users to toggle answers** | `judgment` | `wrong-form-control` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-consider-something-else/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/checkbox/guidance/when-to-consider-something-else.md) | **Single-select only** | `judgment` | `wrong-form-control` | Checkboxes for mutually exclusive options (e.g. "Yes" and "No" as two checkboxes). |
| [usability/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/checkbox/guidance/usability.md) | **Make the label selectable** | `code` | `form-input-missing-label` | Label associated with the input. |
| [usability/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/checkbox/guidance/usability.md) | **List options vertically** | `not-checkable` |  | Layout. |
| [usability/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/checkbox/guidance/usability.md) | **Use positive statements** | `judgment` | `checkbox-label-unclear` | Negative wording ("I don't want…"). |
| [usability/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/checkbox/guidance/usability.md) | **Use logical labels** | `judgment` | `checkbox-label-unclear` | Label whose unchecked state is ambiguous. |
| [usability/5](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/checkbox/guidance/usability.md) | **Use adequate touch targets** | `not-checkable` |  | Touch target size is visual. |
| [usability/6](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/checkbox/guidance/usability.md) | **Don’t mix default and tile variants** | `code` | `mixed-tile-variants` | Tile and default checkboxes in one group. |
| [usability/7](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/checkbox/guidance/usability.md) | **Use a logical order** | `judgment` | `options-not-ordered` | Options in no meaningful order. |
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/checkbox/guidance/accessibility.md) | **Customize form controls accessibly** | `not-checkable` |  | General reminder. |
| [accessibility/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/checkbox/guidance/accessibility.md) | **Use a fieldset and legend for a checkbox group** | `code` | `choice-group-missing-fieldset` | Group of 2+ checkboxes not in a fieldset with legend; also a fieldset around a single checkbox. |
| [accessibility/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/checkbox/guidance/accessibility.md) | **These custom checkboxes are accessible** | `not-checkable` |  | Explains USWDS's implementation. |
| [accessibility/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/checkbox/guidance/accessibility.md) | **Use semantic tags** | `code` | `form-input-missing-label` |  |

## radio-buttons

| Item | Guidance | Group | Issue or rule | Note |
|---|---|---|---|---|
| [when-to-use/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/radio-buttons/guidance/when-to-use.md) | **To display a single selection** | `judgment` | `wrong-form-control` | Positive case: describes correct use. Source for clean examples, not a finding. |
| [when-to-consider-something-else/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/radio-buttons/guidance/when-to-consider-something-else.md) | **Multiple selections** | `judgment` | `wrong-form-control` | Radios where several answers apply. (A single lone radio is also code-checkable.) |
| [when-to-consider-something-else/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/radio-buttons/guidance/when-to-consider-something-else.md) | **Limited space** | `not-checkable` |  | Depends on available space. |
| [when-to-consider-something-else/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/radio-buttons/guidance/when-to-consider-something-else.md) | **Selecting none** | `judgment` | `wrong-form-control` | No way to answer "none". Weak. |
| [usability/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/radio-buttons/guidance/usability.md) | **Use the label as a target** | `code` | `form-input-missing-label` |  |
| [usability/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/radio-buttons/guidance/usability.md) | **List items vertically** | `not-checkable` |  | Layout. |
| [usability/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/radio-buttons/guidance/usability.md) | **Use adequate spacing** | `not-checkable` |  | Spacing is visual. |
| [usability/4](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/radio-buttons/guidance/usability.md) | **Set default values with caution** | `not-checkable` |  | Whether a default is justified needs data the page doesn't have. |
| [usability/5](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/radio-buttons/guidance/usability.md) | **Don’t mix default and tile variants** | `code` | `mixed-tile-variants` |  |
| [usability/6](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/radio-buttons/guidance/usability.md) | **Use a logical order** | `judgment` | `options-not-ordered` |  |
| [accessibility/1](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/radio-buttons/guidance/accessibility.md) | **Customize form controls accessibly** | `not-checkable` |  | General reminder. |
| [accessibility/2](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/radio-buttons/guidance/accessibility.md) | **Use fieldset and legend** | `code` | `choice-group-missing-fieldset` |  |
| [accessibility/3](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/radio-buttons/guidance/accessibility.md) | **Use proper labels and attributes** | `code` | `form-input-missing-label` |  |
