import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';

// The toolbar icon has no popup: clicking it opens the side panel. That click is also what grants activeTab for
// the current tab, so the panel can only read a page after the user clicks the icon on it.
export default defineBackground(() => {
  browser.action.onClicked.addListener((tab) => {
    void browser.sidePanel.open({ windowId: tab.windowId });
  });
});
