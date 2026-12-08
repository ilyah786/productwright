// A link inside a sentence is not held to the touch-target size: WCAG 2.2 success criterion 2.5.8 (Target Size, Minimum) has an
// "inline" exception for a target that is in a sentence. This file holds the one test for "a link inside a sentence"; the capture
// (capture.ts) and the finding builder (runner.ts) both use it.
//
// What the test is, exactly. All of these hold:
//   1. the element is itself a link (a[href]) with no role attribute, or with role="link";
//   2. the link's computed display is "inline";
//   3. the link's line box container (its nearest ancestor whose computed display is not "inline") holds at least
//      INLINE_SENTENCE_MIN_WORDS words that count. A word is a run of letters and the marks that join them, inside one text
//      node. A text node counts when it
//        - is not inside an element that has a role, tabindex or contenteditable attribute, or is an a, button, input, select,
//          textarea, summary or label element (looked for between the text and the container; the container itself and what is
//          above it are not looked at);
//        - is not inside a nested element whose display is not "inline";
//        - has computed visibility "visible" and no ancestor with opacity under 0.4;
//        - has a drawn box with a width and a height (text at font size 0 has none).
// Nothing else is tested. In particular:
//   - the test does not prove that a person can see the words: text that is transparent, in the colour of its background,
//     under another box, very small, cut off by the container's overflow, or moved off the page by a text indent on the
//     container still counts. Words in a nested box whose display is not "inline" (an absolutely placed box, for one) do not
//     count, as said above;
//   - a word that the markup splits over several text nodes counts once for each part.
// Anything else is not "in a sentence" and is measured as before.
import { INLINE_SENTENCE_MIN_WORDS } from './constants.ts';

// Runs in the page: (element) => boolean.
export const IN_SENTENCE = `(el) => {
  if (!el || !el.matches || !el.matches('a[href]')) return false;
  const a = el;
  if (a.hasAttribute('role') && a.getAttribute('role') !== 'link') return false;
  if (getComputedStyle(a).display !== 'inline') return false;
  let box = a.parentElement;
  while (box && getComputedStyle(box).display === 'inline') box = box.parentElement;
  if (!box) return false;
  const CONTROL = 'a,button,input,select,textarea,summary,label,[role],[tabindex],[contenteditable]';
  const faint = (e) => { for (let p = e; p; p = p.parentElement) if (parseFloat(getComputedStyle(p).opacity) < 0.4) return true; return false; };
  let words = 0;
  const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    let ok = true;
    for (let p = n.parentElement; p && p !== box; p = p.parentElement) {
      if (p.matches(CONTROL) || getComputedStyle(p).display !== 'inline') { ok = false; break; }
    }
    if (!ok) continue;
    const cs = getComputedStyle(n.parentElement);
    if (cs.visibility !== 'visible' || faint(n.parentElement)) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    const drawn = [...range.getClientRects()].some((r) => r.width > 0 && r.height > 0);
    if (!drawn) continue;
    words += (n.nodeValue.match(/[\\p{L}\\p{M}]+/gu) || []).length;
    if (words >= ${INLINE_SENTENCE_MIN_WORDS}) return true;
  }
  return false;
}`;
