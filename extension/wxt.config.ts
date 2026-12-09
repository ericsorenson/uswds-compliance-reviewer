import { defineConfig } from 'wxt';

// https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: 'src',
  // Use Manifest V3 everywhere (WXT defaults Firefox and Safari to MV2) so all three
  // browsers share the same `scripting` + `activeTab` permission model.
  manifestVersion: 3,
  manifest: ({ browser }) => ({
    name: 'USWDS Compliance Reviewer',
    description: 'Flags incorrect USWDS component usage on the current page.',
    // activeTab + scripting: the extension can only read a page after the user clicks
    // Scan on it. No host permissions, so it never runs on pages in the background.
    permissions: ['activeTab', 'scripting'],
    action: { default_title: 'USWDS Compliance Reviewer' },
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          id: 'uswds-compliance-reviewer@example.invalid',
          strict_min_version: '140.0',
          // Nothing leaves the browser yet. Change to ['websiteContent'] once scans call the API.
          data_collection_permissions: { required: ['none'] },
        },
      },
    }),
  }),
});
