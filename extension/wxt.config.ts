import { defineConfig } from 'wxt';

// https://wxt.dev/api/config.html
// Chrome only for now; Firefox support was removed to keep the project simple (D32).
export default defineConfig({
  srcDir: 'src',
  manifestVersion: 3,
  manifest: {
    name: 'USWDS Compliance Reviewer',
    description: 'Flags incorrect USWDS component usage on the current page.',
    // activeTab + scripting: the extension can only read a page after the user clicks the toolbar icon on it
    // (which opens the side panel). No host permissions, so it never runs on pages in the background.
    permissions: ['activeTab', 'scripting'],
    action: { default_title: 'USWDS Compliance Reviewer' },
  },
});
