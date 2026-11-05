/** Resolve only recorded original positions. Do not fabricate a pointer into an upstream document.
 * @param {import('./report-types.js').Snapshot|null} snapshot @param {string} pointer
 */
export function originalLocation(snapshot, pointer) {
  if (!snapshot?.locations) return null;
  let candidate = pointer;
  for (;;) {
    const location = snapshot.locations[candidate];
    if (location) return { ...location };
    if (!candidate) return null;
    candidate = candidate.slice(0, candidate.lastIndexOf('/'));
  }
}
