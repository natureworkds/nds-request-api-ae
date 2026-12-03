import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { finishFixture } from './finish-fixture-v3.mjs';

/** Execute the existing timing driver through the installed Playwright library.
 * Native results are labeled as such, never formatted as a fictitious CLI transcript.
 */
export async function runNativeEntryBrowser(base, output, profile, driver, root) {
  const fixtureLog = createWriteStream(path.join(output, 'fixture.log'), { flags: 'wx' });
  const server = spawn(process.execPath, ['scripts/serve-entry-profile-v3.mjs', base], {
    cwd: root,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe', 'ipc']
  });
  server.stdout.pipe(fixtureLog);
  server.stderr.pipe(fixtureLog);
  let browser;
  const messages = [];
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.stdout.once('data', resolve);
      server.once('exit', code => reject(new Error('Performance fixture exited: ' + code)));
    });
    const executablePath =
      profile.browser ??
      (process.platform === 'win32'
        ? path.join(process.env.PROGRAMFILES ?? 'C:/Program Files', 'Google/Chrome/Application/chrome.exe')
        : '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
    browser = await chromium.launch({ executablePath, headless: true });
    const page = await browser.newPage();
    page.on('pageerror', error => messages.push({ type: 'pageerror', message: error.message }));
    page.on('console', message => messages.push({ type: message.type(), message: message.text() }));
    await page.goto('http://127.0.0.1:9550');
    await page.waitForFunction(() => document.querySelector('#status')?.textContent === 'ready');
    await writeFile(path.join(output, 'snapshot.txt'), await page.locator('body').innerText());
    // The driver is a checked-in, trusted test fixture, not remote input.
    const execute = Function('return (' + driver + ')')();
    const result = await execute(page);
    assert.equal(result.results.length, 360);
    const record = { transport: 'playwright-node', browserVersion: browser.version(), executablePath, ...result };
    await writeFile(path.join(output, 'results.json'), JSON.stringify(record, null, 2) + '\n');
    assert.deepEqual(
      messages.filter(message => message.type === 'pageerror'),
      []
    );
  } finally {
    await browser?.close();
    await finishFixture(server);
    await new Promise(resolve => fixtureLog.end(resolve));
    await writeFile(path.join(output, 'console.json'), JSON.stringify(messages, null, 2) + '\n');
  }
}
