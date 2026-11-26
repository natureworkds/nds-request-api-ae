import assert from 'node:assert/strict';

// Only remove the known tool-injected Sites credentials from local verification children.
export function localGitEnvironment(input = process.env) {
  const env = { ...input };
  const removedSitesConfigCount = Number(env.GIT_CONFIG_COUNT ?? 0);
  assert.ok(Number.isSafeInteger(removedSitesConfigCount) && removedSitesConfigCount >= 0);
  for (let index = 0; index < removedSitesConfigCount; index++)
    assert.match(
      env['GIT_CONFIG_KEY_' + index],
      /^(credential|http)\.https:\/\/chatgpt(?:-staging)?\.com\/backend-api\/codex\/sites\/git\/\.(helper|useHttpPath|proactiveAuth|followRedirects)$/u
    );
  if (removedSitesConfigCount)
    for (const key of Object.keys(env)) if (/^GIT_CONFIG_(?:COUNT|KEY_\d+|VALUE_\d+)$/u.test(key)) delete env[key];
  return { env, removedSitesConfigCount };
}
