import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolveGit, runGit } from '../../../../ae/src/cli/format/git-process.js';
export const gitTextRules =
  'src/api/** text eol=lf\n.nds-api/baseline/** text eol=lf\n.nds-api/reports/** text eol=lf\n';
// Every mutation below targets a disposable test repository, never the workspace
// index, user configuration, hooks or remotes.
export async function initTestGit(root) {
  const binary = await resolveGit(root),
    empty = path.join(root, '.test-git-empty-config');
  await writeFile(empty, '');
  const git = async args => {
    const result = await runGit(
      binary,
      root,
      [
        '-c',
        'user.name=fixture',
        '-c',
        'user.email=fixture@example.invalid',
        '-c',
        'commit.gpgSign=false',
        '-c',
        'core.hooksPath=' + path.join(root, '.test-hooks-disabled'),
        ...args
      ],
      '',
      { isolatedConfig: empty }
    );
    assert.equal(result.code, 0, result.stderr);
    return result;
  };
  await git(['init', '--quiet', '--template=']);
  return { git, binary };
}
