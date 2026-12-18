import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';

// The toolbar icon has no popup: clicking it opens the side panel (Chrome) or sidebar (Firefox). That click is
// also what grants activeTab for the current tab, so the panel can only read a page after the user clicks the
// icon on it.
export default defineBackground(() => {
  browser.action.onClicked.addListener((tab) => {
    if (import.meta.env.FIREFOX) {
      // Firefox only opens the sidebar from inside a user action, so no await before this call.
      void (browser as unknown as { sidebarAction: { open(): Promise<void> } }).sidebarAction.open();
    } else {
      void browser.sidePanel.open({ windowId: tab.windowId });
    }
  });
});
