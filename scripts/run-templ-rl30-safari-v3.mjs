import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { selectMatrixCandidate } from './verification/resources/resource-matrix-candidate-v3.mjs';
import { runNativeRl30 } from './verification/host/templ-rl30-native-v3.mjs';
import { createSafariSession, validateSafariEndpoint } from './verification/browser/safari-session-v3.mjs';

const [build, candidateVersion = 'alpha.11', ...flags] = process.argv.slice(2);
if (build) assert.match(build, /^[a-z0-9-]+$/u);
assert.ok(
  flags.every(
    flag =>
      [
        '--diagnostics',
        '--trace-static',
        '--trace-context',
        '--trace-documents',
        '--trace-native-404',
        '--ui-navigation',
        '--defer-frame',
        '--delay-root',
        '--unique-parent-navigation',
        '--unique-frame-navigation',
        '--stable-assets',
        '--module-diagnostics',
        '--dependency-diagnostics',
        '--static-close',
        '--fresh-origin',
        '--antd-only',
        '--naive-only',
        '--antd-first',
        '--webdriver-shared',
        '--webdriver-fresh',
        '--webdriver-retain-tabs',
        '--unique-navigation'
      ].includes(flag) ||
      /^--repeat=[1-9]$/u.test(flag) ||
      /^--between-ui=(?:0|15000|40000)$/u.test(flag) ||
      flag.startsWith('--webdriver-endpoint=')
  )
);
assert.equal(new Set(flags).size, flags.length, 'Duplicate Safari isolation flag');
assert.ok(!flags.includes('--dependency-diagnostics') || flags.includes('--module-diagnostics'));
assert.ok(!flags.includes('--trace-context') || flags.includes('--trace-static'));
assert.ok(!flags.includes('--trace-documents') || flags.includes('--trace-context'));
assert.ok(!flags.includes('--trace-native-404') || flags.includes('--trace-documents'));
assert.ok(!flags.includes('--defer-frame') || (flags.includes('--trace-documents') && flags.includes('--diagnostics')));
assert.ok(!flags.includes('--delay-root') || flags.includes('--trace-documents'));
assert.ok(
  flags.filter(flag =>
    ['--unique-navigation', '--unique-parent-navigation', '--unique-frame-navigation'].includes(flag)
  ).length <= 1
);
assert.ok(!flags.includes('--stable-assets') || flags.includes('--trace-static'));
assert.ok(!(flags.includes('--antd-only') && flags.includes('--antd-first')));
assert.ok(!flags.includes('--naive-only') || (!flags.includes('--antd-only') && !flags.includes('--antd-first')));
assert.ok(!(flags.includes('--webdriver-shared') && flags.includes('--webdriver-fresh')));
assert.ok(!flags.includes('--ui-navigation') || !flags.some(flag => flag.startsWith('--webdriver-')));
assert.ok(flags.filter(flag => flag.startsWith('--repeat=')).length <= 1);
assert.ok(flags.filter(flag => flag.startsWith('--between-ui=')).length <= 1);
const gapFlag = flags.find(flag => flag.startsWith('--between-ui='));
assert.ok(!gapFlag || !flags.some(flag => ['--naive-only', '--antd-only', '--ui-navigation'].includes(flag)));
const repeats = Number(flags.find(flag => flag.startsWith('--repeat='))?.split('=')[1] ?? 1);
const transport = flags.includes('--webdriver-shared')
  ? 'webdriver-shared'
  : flags.includes('--webdriver-fresh')
    ? 'webdriver-fresh'
    : 'native-open';
const endpoints = flags.filter(flag => flag.startsWith('--webdriver-endpoint='));
const retainTabs = flags.includes('--webdriver-retain-tabs');
assert.ok(!retainTabs || transport === 'webdriver-shared');
assert.ok(endpoints.length <= 1 && (!endpoints.length || transport !== 'native-open'));
const endpoint = endpoints.length
  ? validateSafariEndpoint(endpoints[0].slice('--webdriver-endpoint='.length))
  : undefined;
const safari = '/Applications/Safari.app';
const appVersion = execFileSync(
  '/usr/libexec/PlistBuddy',
  ['-c', 'Print :CFBundleShortVersionString', safari + '/Contents/Info.plist'],
  { encoding: 'utf8' }
).trim();
assert.equal(appVersion, '27.2');
const sessions = [],
  navigation = [],
  outputs = [];
let shared;
try {
  if (transport === 'webdriver-shared') {
    shared = await createSafariSession({ endpoint });
    sessions.push(shared);
  }
  for (let repeat = 1; repeat <= repeats; repeat++) {
    const result = await runNativeRl30({
      id: 'safari',
      diagnostics: flags.includes('--diagnostics'),
      moduleDiagnostics: flags.includes('--module-diagnostics'),
      dependencyDiagnostics: flags.includes('--dependency-diagnostics'),
      profile:
        flags.includes('--static-close') || flags.includes('--trace-native-404')
          ? {
              ...(flags.includes('--static-close') ? { staticConnectionClose: true } : {}),
              ...(flags.includes('--trace-native-404') ? { traceNative404: true } : {})
            }
          : undefined,
      traceStaticRequests: flags.includes('--trace-static'),
      traceRequestContext: flags.includes('--trace-context'),
      traceDocuments: flags.includes('--trace-documents'),
      deferFrame: flags.includes('--defer-frame'),
      delayRoot: flags.includes('--delay-root'),
      uniqueParent: flags.includes('--unique-parent-navigation'),
      uniqueFrame: flags.includes('--unique-frame-navigation'),
      stableAssets: flags.includes('--stable-assets'),
      freshOrigin: flags.includes('--fresh-origin'),
      ...(gapFlag ? { betweenUiMs: Number(gapFlag.split('=')[1]) } : {}),
      uniqueNavigation: flags.includes('--unique-navigation'),
      uiOrder: flags.includes('--naive-only')
        ? ['naive']
        : flags.includes('--antd-only')
          ? ['antd']
          : flags.includes('--antd-first')
            ? ['antd', 'naive']
            : undefined,
      source: build ? '.workbuddy/dev16-' + candidateVersion.replace('.', '') + '-rl30-' + build : undefined,
      candidate: selectMatrixCandidate(candidateVersion),
      metadata: {
        appVersion,
        driver: execFileSync('/usr/bin/safaridriver', ['--version'], { encoding: 'utf8' }).trim(),
        transport,
        uiNavigation: flags.includes('--ui-navigation'),
        retainTabs,
        driverOwnership: endpoint ? 'external' : 'owned',
        repeat,
        navigation
      },
      userAgent: /Version\/.+Safari\//u,
      async open(url, dir) {
        if (flags.includes('--ui-navigation')) {
          console.log(JSON.stringify({ awaitingUiNavigation: url }));
          return;
        }
        if (transport === 'native-open') {
          execFileSync('/usr/bin/open', ['-a', safari, url]);
          return;
        }
        const session = shared ?? (await createSafariSession({ endpoint }));
        if (!shared) sessions.push(session);
        try {
          if (retainTabs) await session.openTab(url);
          else await session.navigate(url);
          navigation.push({
            repeat,
            ui: path.basename(dir),
            sessionIdHash: session.idHash,
            browserVersion: session.capabilities?.browserVersion,
            observed: await session.inspect()
          });
        } catch (error) {
          if (!shared) await session.stop();
          throw error;
        }
        return () => (shared ? (retainTabs ? undefined : session.navigate('about:blank')) : session.stop());
      }
    });
    outputs.push(result.out);
  }
} finally {
  if (shared) await shared.stop();
  for (const output of outputs)
    await writeFile(
      path.join(output, 'session-cleanup.json'),
      JSON.stringify(
        { transport, sessions: sessions.map(session => ({ idHash: session.idHash, ...session.lifecycle })) },
        null,
        2
      ) + '\n'
    );
}
