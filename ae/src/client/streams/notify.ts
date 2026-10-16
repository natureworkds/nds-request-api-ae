/** Consumer observers cannot interrupt resource cleanup or trigger transport retries. */
export function notify(callback: () => void): void {
  try {
    callback();
  } catch {
    /* Observer failure does not change transport state. */
  }
}
