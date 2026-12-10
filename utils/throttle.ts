/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Throttles a callback to at most once per `delay` ms, WITH a trailing call:
 * the most recent suppressed arguments are invoked when the window expires,
 * so final knob positions are never dropped (Tier-4 fix; previous leading-only
 * implementation silently lost trailing values).
 */
export function throttle<T extends (...args: Parameters<T>) => ReturnType<T>>(
  func: T,
  delay: number,
): (...args: Parameters<T>) => ReturnType<T> {
  let lastCall = -Infinity;
  let lastResult: ReturnType<T>;
  let trailingTimer: ReturnType<typeof setTimeout> | null = null;
  let trailingArgs: Parameters<T> | null = null;
  return (...args: Parameters<T>) => {
    const now = Date.now();
    const remaining = delay - (now - lastCall);
    if (remaining <= 0) {
      if (trailingTimer) { clearTimeout(trailingTimer); trailingTimer = null; trailingArgs = null; }
      lastCall = now;
      lastResult = func(...args);
    } else {
      trailingArgs = args;
      if (!trailingTimer) {
        trailingTimer = setTimeout(() => {
          trailingTimer = null;
          lastCall = Date.now();
          if (trailingArgs) {
            const a = trailingArgs;
            trailingArgs = null;
            lastResult = func(...a);
          }
        }, remaining);
      }
    }
    return lastResult;
  };
}
