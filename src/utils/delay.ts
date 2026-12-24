/**
 * Runs `callback` once, `delay` ms after the last call, with the last arguments.
 * The result of `callback` is not returned. There is no cancel method.
 *
 * @example
 *
 * const search = debounce((query: string) => console.log(query), 300);
 * input.oninput = () => search(input.value);
 */
export function debounce<T extends (...args: any[]) => void>(
  callback: T,
  delay: number,
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout>;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => callback(...args), delay);
  };
}

/**
 * Runs `callback` only on a second call made within `delta` ms of the first one
 * (double click / double key press). The first call alone does nothing.
 *
 * @example
 *
 * button.onclick = triggerIfRapid(() => console.log("Double click!"), 500);
 */
export function triggerIfRapid<T extends (...args: any[]) => void>(
  callback: T,
  delta: number,
): (...args: Parameters<T>) => void {
  let lastTime = 0;
  return (...args: Parameters<T>) => {
    const now = Date.now();
    if (now - lastTime <= delta) {
      callback(...args);
      lastTime = 0; // Reset to prevent repeated triggers
    } else {
      lastTime = now;
    }
  };
}

/**
 * Runs `callback` immediately, then ignores further calls for `wait` ms.
 * Ignored calls are dropped, not run later.
 *
 * @example
 *
 * window.onscroll = throttle(() => console.log(window.scrollY), 200);
 */

export function throttle<T extends (...args: any[]) => void>(
  callback: T,
  wait: number,
): (...args: Parameters<T>) => void {
  let isThrottled = false;
  return (...args: Parameters<T>) => {
    if (!isThrottled) {
      callback(...args);
      isThrottled = true;
      setTimeout(() => (isThrottled = false), wait);
    }
  };
}

/**
 * Wait for given amount of time.
 *
 * @example
 *
 * await wait(1000); // Waits for 1 second
 */

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
