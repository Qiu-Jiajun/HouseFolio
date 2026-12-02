/**
 * A15: single source of truth for "a viewing is still happening".
 * The agenda grouping and the Now card both read these, so a viewing can
 * never be "overdue" in one place and "on site" in the other.
 */
export const VIEWING_ONSITE_WINDOW_MIN = 90;
/** Show navigation first when the viewing starts within this many minutes. */
export const VIEWING_SOON_WINDOW_MIN = 90;
/** A viewing counts as "on site" from this many minutes before its start. */
export const VIEWING_ARRIVE_EARLY_MIN = 15;
