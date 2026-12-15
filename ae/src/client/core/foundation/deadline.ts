/** Browser timers clamp long delays. Schedule bounded chunks and recheck a
 * monotonic deadline instead of treating an early timer callback as expiry. */
export function deadlineTimer(deadline: number, expire: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>,
    stopped = false;
  const check = () => {
    if (stopped) return;
    const remaining = deadline - performance.now();
    if (remaining <= 0) {
      stopped = true;
      expire();
    } else timer = setTimeout(check, Math.min(remaining, 2147483647));
  };
  check();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
