/** Plain-language titles and fixes for the AI review's checks (taxonomy.json, D17), for the side panel. Display
 * only: the check descriptions the model sees (rag-prompts.json) stay as they were evaluated (D24). The rules'
 * equivalent is rule-info.ts. */
import type { Check } from '../ai/component-check';

const TITLES: Record<string, string> = {
  'button-for-navigation': 'Button that goes to another page',
  'button-label-unclear': 'Unclear button text',
  'vague-link-text': 'Link text doesn’t say where it goes',
  'link-for-action': 'Link that does an action',
  'alert-wrong-severity': 'Alert type doesn’t fit the message',
  'alert-for-static-content': 'Alert used for content that isn’t urgent',
  'alert-type-not-in-text': 'Alert type shown only by color and icon',
  'alert-message-unhelpful': 'Unhelpful alert message',
  'card-misused': 'Card used where something else fits better',
  'accordion-hides-critical-content': 'Accordion hides content everyone needs',
  'accordion-too-little-content': 'Accordion with too little content',
  'modal-misused': 'Modal that interrupts when it doesn’t need to',
};

const FIXES: Record<string, string> = {
  'button-for-navigation': 'Use a link (<a href>) to go to another page. Buttons are for actions.',
  'button-label-unclear':
    'Start the button text with a verb that says what happens, such as “File a complaint” instead of “Submit”.',
  'vague-link-text':
    'Write link text that makes sense on its own, such as “Read the eligibility rules” instead of “Click here”.',
  'link-for-action':
    'Use a <button> for actions such as submitting, deleting or opening something. Links are for going to another page.',
  'alert-wrong-severity': 'Choose the alert type that matches the message: success, info, warning, error or emergency.',
  'alert-for-static-content':
    'Alerts are for timely, important messages. For background information that’s always there, use a summary box or plain text.',
  'alert-type-not-in-text':
    'Start the alert text with a word that names its type, such as “Error” or “Warning”, so people who can’t see the color or icon still know.',
  'alert-message-unhelpful':
    'Say what happened and what to do next, in plain words, without blaming the reader or showing error codes.',
  'card-misused':
    'Use cards for a group of related items people choose between. For rows of data use a table, for one call to action use a button, and for text read in order use plain text.',
  'accordion-hides-critical-content':
    'Show information most people need, such as requirements or deadlines, on the page instead of inside a closed accordion.',
  'accordion-too-little-content':
    'Show this content on the page instead. An accordion adds clicks here without saving space.',
  'modal-misused':
    'Use a modal only when people must respond before going on. Show success and error messages in an alert, put steps on their own pages, and link to other sites without a warning pop-up.',
};

/** The check's short title, or its id if it has none. */
export function aiTitle(checkId: string): string {
  return TITLES[checkId] ?? checkId;
}

/** What to do about a finding for this check, or the check's own description if there's no fix text. */
export function aiFix(check: Check): string {
  return FIXES[check.id] ?? check.problem;
}
