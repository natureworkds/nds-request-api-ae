import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { readFile, writeFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pause } from './cdp-profile-v3.mjs';

/** ETW stays outside the SDK. Only owned process metadata crosses this handshake. */
export async function startNativeEtw(client, base, tool, root) {
  assert.equal(process.platform, 'win32');
  const executable = await realpath(path.resolve(root, tool));
  assert.ok(executable.startsWith(path.join(root, '.workbuddy') + path.sep));
  const info = await client.send('SystemInfo.getProcessInfo');
  const browserPid = info.processInfo.find(row => row.type === 'browser')?.id;
  assert.ok(Number.isSafeInteger(browserPid) && browserPid > 0);
  const command =
    `$ownedRoot=${browserPid}; $all=@(Get-CimInstance Win32_Process); ` +
    '$set=New-Object "System.Collections.Generic.HashSet[int]"; [void]$set.Add($ownedRoot); ' +
    'do{$changed=$false;foreach($p in $all){if($set.Contains([int]$p.ParentProcessId) -and $set.Add([int]$p.ProcessId)){$changed=$true}}}while($changed); ' +
    '$rows=@($all | Where-Object {$set.Contains([int]$_.ProcessId)} | ForEach-Object {' +
    '$role=if($_.ProcessId -eq $ownedRoot){"browser"}elseif($_.CommandLine -match "network.mojom.NetworkService"){"network"}' +
    'elseif($_.CommandLine -match "--type=renderer"){"renderer"}else{"utility"}; ' +
    '[pscustomobject]@{pid=[int]$_.ProcessId;parent=[int]$_.ParentProcessId;role=$role}}); ' +
    '[Console]::Out.Write((ConvertTo-Json -InputObject $rows -Compress))';
  const processes = JSON.parse(
    execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 15000
    })
  );
  assert.ok(
    processes.some(row => row.role === 'network'),
    'Owned network service not found'
  );
  const pids = [...new Set([process.pid, ...processes.map(row => row.pid)])];
  const request = { workspace: root, output: base, parentPid: process.pid, pids };
  const requestFile = path.join(base, 'etw-request.json');
  await writeFile(requestFile, JSON.stringify(request, null, 2));
  const log = createWriteStream(path.join(base, 'etw-collector.log'), { flags: 'wx' });
  const child = spawn('dotnet', [executable, requestFile], {
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' }
  });
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  const closed = new Promise(resolve => child.once('close', resolve));
  let ready;
  async function stop() {
    await writeFile(path.join(base, 'etw-stop'), 'stop\n');
    const exited = await Promise.race([closed.then(() => true), pause(15000).then(() => false)]);
    if (!exited && ready?.sessionName) {
      assert.match(ready.sessionName, /^NdsWs-[a-f0-9]{32}$/u);
      execFileSync('logman', ['stop', ready.sessionName, '-ets'], { windowsHide: true, stdio: 'ignore' });
      child.kill();
      await closed;
    }
    await new Promise(resolve => log.end(resolve));
    return JSON.parse(await readFile(path.join(base, 'etw-result.json'), 'utf8'));
  }
  try {
    for (let i = 0; i < 300; i++) {
      try {
        ready = JSON.parse(await readFile(path.join(base, 'etw-ready.json'), 'utf8'));
        break;
      } catch (error) {
        if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
      }
      if (child.exitCode !== null) throw new Error('ETW collector exited before ready');
      await pause(100);
    }
    assert.ok(ready?.ready, 'ETW collector readiness timed out');
    await writeFile(
      path.join(base, 'etw-processes.json'),
      JSON.stringify({ processes, serverPid: process.pid }, null, 2)
    );
    return {
      ready,
      processes,
      toolSha256: createHash('sha256')
        .update(await readFile(executable))
        .digest('hex'),
      stop
    };
  } catch (error) {
    await stop().catch(() => {});
    throw error;
  }
}
