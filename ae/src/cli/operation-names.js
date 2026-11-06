/** Shared path derivation. An empty groupPaths retains the complete path for a
 * canonical ID; public names pass the configured group's paths instead.
 * @param {string} method @param {string} route @param {readonly string[]} groupPaths
 */
export function deriveOperationName(method, route, groupPaths) {
  const paths = [...new Set(groupPaths)].map(value => value.split('/').filter(Boolean));
  let prefix = 0;
  if (paths.length > 1)
    while (paths[0]?.[prefix] && paths.every(parts => parts[prefix] === paths[0]?.[prefix])) prefix++;
  /** @param {string} value */
  const title = value => value.charAt(0).toUpperCase() + value.slice(1);
  return (
    method.toLowerCase() +
    route
      .split('/')
      .filter(Boolean)
      .slice(prefix)
      .map(part => (/^\{.*\}$/u.test(part) ? 'By' + title(part.slice(1, -1)) : part.split('-').map(title).join('')))
      .join('')
  );
}
