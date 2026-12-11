# Class audit of the showcase snapshots

Each site's `usa-` classes (homepage plus up to two linked pages, as rendered during the survey),
checked against the extension's USWDS 3 class list and its list of classes removed in 2.0 or 3.0.
Counts are by distinct class per site unless they say elements.

- Sites with any `usa-` class: 85
- Sites using at least one deprecated class: 51
- Distinct deprecated classes per site, summed: 612 (removed in 2.0: 564, removed in 3.0: 48)
- Elements with a deprecated class: 2680
- Sites using at least one unknown (never-USWDS) class: 67

## Most widespread deprecated classes

| Class | Sites | Replacement |
|---|---|---|
| `usa-grid` | 24 | .grid-container |
| `usa-layout-docs` | 21 | (none documented) |
| `usa-banner-inner` | 21 | .usa-banner__inner |
| `usa-banner-header` | 18 | .usa-banner__header |
| `usa-width-one-half` | 17 | .grid-col-6 |
| `usa-media_block-body` | 16 | .usa-media-block__body |
| `usa-accordion-content` | 15 | .usa-accordion__content |
| `usa-banner-icon` | 15 | .usa-banner__icon |
| `usa-media_block-img` | 15 | .usa-media-block__img |
| `usa-banner-guidance-gov` | 15 | .usa-banner__guidance |
| `usa-banner-guidance-ssl` | 15 | .usa-banner__guidance |
| `usa-layout-docs__main` | 15 | (none documented) |
| `usa-accordion-button` | 14 | .usa-accordion__button |
| `usa-width-one-third` | 14 | .grid-col-4 |
| `usa-banner-button` | 14 | .usa-banner__button |
| `usa-banner-content` | 14 | .usa-banner__content |
| `usa-banner-button-text` | 13 | .usa-banner__button-text |
| `usa-unstyled-list` | 12 | .usa-list--unstyled |
| `usa-logo-text` | 11 | .usa-logo__text |
| `usa-header-extended` | 11 | .usa-header--extended |

## Most widespread unknown classes

Typos, site-specific classes using the reserved `usa-` prefix, and classes from other versions or
forks that aren't in the deprecated list.

| Class | Sites |
|---|---|
| `usa-footer--medium` | 9 |
| `usa-logo__img` | 6 |
| `usa-button--primary` | 4 |
| `usa-footer-container` | 4 |
| `usa-header--extended-megamenu` | 4 |
| `usa-card__media--indent` | 3 |
| `usa-card__members` | 3 |
| `usa-card__member-count` | 3 |
| `usa-card__members-icon` | 3 |
| `usa-sticky-sidenav` | 3 |
| `usa-footer__primary-section__menu` | 3 |
| `usa-footer__intermediate-section` | 3 |
| `usa-social-link--linkedin` | 3 |
| `usa-process-list__text` | 2 |
| `usa-button--in-nav` | 2 |
| `usa-navbar-button-group` | 2 |
| `usa-button-small` | 2 |
| `usa-main-end__return-to-top` | 2 |
| `usa-input__label` | 2 |
| `usa-menu-item` | 2 |
