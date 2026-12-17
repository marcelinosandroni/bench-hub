import type { Page } from "@playwright/test";

/**
 * Shared geometric audit of DESIGN.md §4b.5.
 *
 * `offenders` only reports elements that actually push the document wider:
 * a box inside an ancestor that clips or scrolls on X (a dense table inside
 * `overflow-x-auto`) is contained by its own frame and is not a page
 * overflow. The hard assertion is still `scrollWidth <= clientWidth`.
 */
export async function findOverflow(page: Page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const isContained = (el: Element): boolean => {
      for (let node = el.parentElement; node && node !== doc; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (/(auto|scroll|hidden|clip)/.test(style.overflowX)) return true;
      }
      return false;
    };
    const offenders = [...document.querySelectorAll("*")]
      .filter((el) => el.getBoundingClientRect().right > doc.clientWidth + 1 && !isContained(el))
      .map((el) => `${el.tagName}.${el.className}`.slice(0, 80))
      .slice(0, 5);
    return { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, offenders };
  });
}

/** Every `a` and `button` with a visible box must be at least 44×44px. */
export async function findSmallTapTargets(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("a, button")]
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && (rect.width < 44 || rect.height < 44);
      })
      .map((el) => `${el.tagName} "${(el.textContent ?? "").trim().slice(0, 30)}"`),
  );
}
