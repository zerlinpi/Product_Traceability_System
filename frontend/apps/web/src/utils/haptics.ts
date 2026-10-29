/**
 * Haptic feedback.
 *
 * The scan pages are used standing up, often with gloves, and the operator is
 * looking at the product rather than the screen: a short vibration is the
 * fastest way to confirm "the scan landed" or "the scan was rejected". Only
 * Android browsers implement the Vibration API; everywhere else (iOS Safari,
 * every desktop browser) this is a silent no-op, so callers never branch.
 */

/** Confirm a successful action (a scan that resolved, a write that committed). */
export const HAPTIC_SUCCESS = 18

/** Reject: three short pulses, the same rhythm the scan pages used before. */
export const HAPTIC_ERROR = [120, 60, 120]

export function haptic(pattern: number | number[] = HAPTIC_SUCCESS) {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return
  }
  try {
    navigator.vibrate(pattern)
  }
  catch {
    // Some browsers throw when the page is not visible; feedback is optional.
  }
}
