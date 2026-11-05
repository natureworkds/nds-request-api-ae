// Only an exact generated hook plus the project's declared command is owned.
// A marker alone is insufficient: a custom hook may mention the same manager.
export function isOwnedHook(content, command, prepend) {
  if (!content) return true;
  if (typeof command !== 'string' || !prepend) return false;
  const normalize = value => value.replace(/\r\n/g, '\n').trimEnd();
  return normalize(content) === normalize(prepend + command);
}
