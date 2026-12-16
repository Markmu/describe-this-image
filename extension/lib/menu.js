// Geometry of a dropdown menu against its trigger, in viewport pixels. Pure so the narrow side
// panel cases (a trigger near the bottom, a right-aligned field, a tiny width) are unit-tested.
export const MENU_GAP = 6; // between the trigger and the menu
export const MENU_MARGIN = 8; // to the viewport edges
export const MENU_MIN_WIDTH = 176;
export const MENU_UI_MIN_WIDTH = 208; // the interface-language menu: native names must not wrap
export const MENU_MAX_HEIGHT = 440; // like the site's language menu
export const MENU_UI_MAX_HEIGHT = 480; // the interface-language menu: all eleven names fit without scrolling
export const MENU_MIN_HEIGHT = 80;

/**
 * The menu opens below the trigger, left-aligned with it (right-aligned for `align: "end"`), is at
 * least `minWidth` wide but never wider than the viewport, and is at most `MENU_MAX_HEIGHT` high.
 * It flips above the trigger when its content (`menuHeight`, measured) does not fit below and more
 * room is above; the height is then capped to the room on the chosen side, never above `maxHeight`.
 */
export function placeMenu({ trigger, viewport, align = "start", menuHeight = MENU_MAX_HEIGHT, minWidth = MENU_MIN_WIDTH, maxHeight = MENU_MAX_HEIGHT, margin = MENU_MARGIN, gap = MENU_GAP }) {
  const width = menuWidth({ trigger, viewport, minWidth, margin });
  const wanted = align === "end" ? trigger.right - width : trigger.left;
  const left = Math.max(margin, Math.min(wanted, viewport.width - margin - width));
  const below = viewport.height - trigger.bottom - gap - margin;
  const above = trigger.top - gap - margin;
  const flip = below < Math.max(menuHeight, MENU_MIN_HEIGHT) && above > below;
  const room = Math.max(MENU_MIN_HEIGHT, Math.min(maxHeight, flip ? above : below));
  return { left, width, maxHeight: room, above: flip, top: flip ? null : trigger.bottom + gap, bottom: flip ? viewport.height - trigger.top + gap : null };
}

/** At least the trigger's width and `minWidth`, never wider than the viewport minus its margins. */
export function menuWidth({ trigger, viewport, minWidth = MENU_MIN_WIDTH, margin = MENU_MARGIN }) {
  return Math.min(Math.max(trigger.width, minWidth), Math.max(0, viewport.width - margin * 2));
}
