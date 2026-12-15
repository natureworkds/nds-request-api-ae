import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const hash = b => createHash('sha256').update(b).digest('hex');
const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
const candidate = {
  version: '3.0.0-alpha.9',
  sha256: '0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b'
};
const verified = await verifyPreparedProfile(root, 'tests/fixtures/resources/profiles/entry-alpha9-rl04-profile-v3.json', candidate);
const { capture, base, prep, artifact } = verified;
assert.deepEqual(capture.result, {
  sources: 2,
  callsPerSource: 100,
  accepted: 128,
  rejected: 72,
  aborted: 128,
  reused: 2,
  destroyed: 'destroyed'
});
const network = await json(path.join(base, 'network.json'));
for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[key], 0);
assert.equal(network.requests.filter(r => r.batch?.startsWith('rl04-')).length, network.requests.length - 2);
assert.ok(network.requests.filter(r => r.batch?.startsWith('rl04-')).length >= 1);
assert.ok(network.requests.filter(r => r.batch?.startsWith('rl04-')).length <= 8);
assert.equal(network.requests.filter(r => r.label?.startsWith('rl04-reuse-')).length, 2);

// Only module specifiers change; assertions and public/private component boundaries do not.
const adapterBase = path.join(base, 'installed-components');
await mkdir(adapterBase, { recursive: true });
const adapters = [];
for (const source of ['tests/runtime/streams-v3-parser.test.mjs', 'tests/runtime/streams-v3-consumers.test.mjs']) {
  const original = await readFile(path.join(root, source), 'utf8');
  const replacements = [];
  const adapted = original.replace(/'\.\.\/ae\/dist\/client\/([^']+)'/gu, (_, relative) => {
    assert.ok(!relative.includes('..'));
    const target = path.join(prep.candidate.installed, 'dist/client', relative);
    replacements.push({ relative, target, sha256: artifact.hashes['dist/client/' + relative] });
    assert.ok(artifact.hashes['dist/client/' + relative]);
    return JSON.stringify(pathToFileURL(target).href);
  });
  assert.ok(replacements.length > 0);
  const output = path.join(adapterBase, path.basename(source));
  await writeFile(output, adapted);
  adapters.push({ source, sourceSha256: hash(original), output, adaptedSha256: hash(adapted), replacements });
}
const testArgs = ['--test', ...adapters.map(a => a.output)];
let componentOutput;
try {
  componentOutput = execFileSync(process.execPath, testArgs, { encoding: 'utf8' });
} catch (error) {
  await writeFile(path.join(base, 'component-failed.txt'), String(error.stdout) + String(error.stderr));
  throw error;
}
assert.match(componentOutput, /# tests 8\s+# suites 0\s+# pass 8\s+# fail 0/u);
await writeFile(path.join(base, 'component-tests.txt'), componentOutput);
const designFile = 'docs/development/request-api-ae-resource-limits.examples.json';
const design = await json(designFile);
assert.equal(design.cases.length, 44);
const evidence = {
  http: 'dev16-alpha9-http-defaults-20261117',
  parity: 'dev16-alpha9-parity-20261117',
  total: 'dev16-alpha9-retention-20261116',
  stream: 'dev16-alpha9-flow-20261116',
  ownership: 'dev17-alpha9-ownership-20261116',
  long: 'dev16-alpha9-long-comparison-20261116',
  sse: 'dev16-alpha9-rl35-20261117',
  checkpoint: 'dev16-alpha9-rl29-20261117',
  next: 'dev16-alpha9-rl19-20261117',
  wsnext: 'dev16-alpha9-ws-next-20261117',
  preflight: 'dev16-alpha9-rl11-20261117',
  privacy: 'dev16-alpha9-rl27-20261117',
  retryState: 'dev16-alpha9-rl26-20261117',
  heartbeat: 'dev16-alpha9-rl24-25-20261117',
  sendBudget: 'dev16-alpha9-rl22-23-34-20261117',
  queueLifecycle: 'dev16-alpha9-rl05-08-20261118',
  controlHandoff: 'dev16-alpha9-rl09-10-20261118'
};
const scope = {};
function bind(ids, keys, gap) {
  for (const id of ids) scope[id] = { keys, gap };
}
bind([1, 2, 3], ['http', 'parity', 'total'], '默认限额/取消已有部分；全部等待阶段和平台组合未完整覆盖');
bind(
  [5, 6, 7, 8],
  ['queueLifecycle'],
  '三轮15秒累计队列/1.7秒总期限/退避留存、9个迟到读体竞态及三轮1000join通过；读体门闩/只读私有计数、sharedWork128隔离配置，非全默认/自然网络迟到/平台完整验收'
);
bind(
  [9],
  ['controlHandoff'],
  '三轮128业务/单刷新/每origin2控制通过；实例8个ticket满额结算重复申请许可，三轮API_SHARED_WORK_LIMIT，已测未达标；失败释放与降至7后复用通过，新候选待修'
);
bind(
  [10],
  ['controlHandoff'],
  '三轮真实生成SSE/HTTP和WS票据移交、活跃流超出500ms HTTP期限仍open、取消/销毁/超时/错误媒体/204/坏票据/403/握手网络错误释放通过；不外推任意竞态/长期/平台'
);
bind(
  [11],
  ['preflight'],
  '33实例资源字段×8非法值、9关联、HTTP/SSE/WS局部共364反例通过，凭据与I/O均0；非全部认证/重试/心跳/JS对象形状或跨平台验收'
);
bind(
  [12, 13, 14, 15, 31, 32, 33],
  ['stream', 'total'],
  '浏览器边界已有部分；本轮安装包Node组件8测试补UTF8/多事件/注释/底层存储与引用释放，精确设计规模和完整链路未全覆盖'
);
bind([16, 17], ['total'], '默认30秒/空闲样例通过；设计60000ms空闲及全部后台/恢复组合未覆盖');
bind([18, 20], ['stream'], '浏览器有限消息/消费者/发送边界，精确设计输入和所有transport/视图组合尚未逐项覆盖');
bind([19, 21], [], '源码测试可定位，不以源码存在视为同包浏览器并发next/async监听/订阅前行为通过');
bind(
  [22, 23, 34],
  ['sendBudget'],
  '三轮6种字节边界、真实bufferedAmount1048570+7拒绝/6接纳、满额拒绝与显式重试及健康消费者/生成SSE继续通过；非OS内核耗尽/长期/任意输入/平台'
);
bind(
  [24, 25],
  ['heartbeat'],
  '三轮1字节预算拒绝心跳且不伪报超时/刷新、正常网络重连正对照、SSE/WS资源终止200ms无重连和9次原生无参close通过；非真实内核缓冲饱和/长期/默认profile/平台'
);
bind(
  [26],
  ['retryState'],
  '三轮已发503→重试排队超时保留may-have-executed、未发接纳/排队not-sent、POST不自动重放及SSE消费者作用域通过；500ms小配置，不外推断网/累计多轮/真实业务/平台'
);
bind(
  [27],
  ['privacy'],
  '真实SSE/WS溢出同一错误与HTTP接纳/取消/422、8类构造JSON白名单及10码宿主分支通过；非任意JS值/直接打印原错误/templ框架UI/平台完整验收'
);
bind(
  [28, 36],
  ['ownership', 'parity', 'stream'],
  '共享所有权/句柄释放有限样例；全部关闭/迟到open/data/新登记竞态未逐一验收'
);
bind([29], [], '资源终止后的显式checkpoint恢复与解析ID区别，本轮未补同包专项');
bind([30], ['stream', 'total', 'long'], '有限Chrome样例不等于templ/最低稳定浏览器/所有RL及生产profile完整联合验收');
bind([35], [], 'WS慢消费者隔离不能替代SSE慢/健康消费者的独立同包场景');
bind(
  [37, 38, 39, 40, 41, 42, 43, 44],
  ['total', 'ownership', 'stream'],
  '共享任务/记录/会话/销毁有有限证据；精确设计输入、上下文长度和全部不合作回调组合未逐项完整验收'
);
scope[4] = { keys: [], gap: '本轮两source各100调用同origin共享128/拒72固定样例通过；更多平台/控制并发组合仍未验' };
scope[35] = {
  keys: ['sse'],
  gap: '小容量真实生成SSE慢消费者局部溢出、健康/同伴句柄继续及额度复用固定样例通过；默认大容量/平台与全部终止组合未验'
};
scope[29] = {
  keys: ['checkpoint'],
  gap: '真实生成SSE已交付100但业务checkpoint90，资源终止后显式resumeFrom90发网回放；固定内存样例通过，真实持久化/幂等/服务端回放可靠性未验'
};
scope[19] = {
  keys: ['next', 'wsnext'],
  gap: 'SSE及WS各1待决+100额外next、登记/退出/关闭固定场景通过；任意竞态、平台和堆保留仍未验'
};
scope[21] = {
  keys: ['wsnext'],
  gap: 'WS订阅前3帧/80ms窗口无历史、async宿主未完成仍交付/关闭固定样例通过；不保证全堆/宿主任务有界或任意负载平台'
};
const files = {};
for (const stem of Object.values(evidence)) {
  const f = 'docs/verification/' + stem + '.json';
  const bytes = await readFile(path.join(root, f));
  assert.equal(JSON.parse(bytes).candidate.sha256, candidate.sha256);
  files[f] = hash(bytes);
}
const rows = design.cases.map(c => {
  const n = Number(c.id.replace('RL', ''));
  assert.ok(scope[n], c.id);
  return {
    id: c.id,
    design: c,
    status:
      n === 9
        ? '已测未达标，完整验收未完成'
        : [4, 5, 6, 7, 8, 10, 11, 19, 21, 22, 23, 24, 25, 26, 27, 29, 34, 35].includes(n)
          ? '固定样例通过，完整验收未完成'
          : '部分证据或待补，完整验收未完成',
    evidence: scope[n].keys.map(k => 'docs/verification/' + evidence[k] + (k === 'http' ? '.json' : '.md')),
    componentEvidence: [12, 13, 15, 31, 32, 33].includes(n)
      ? 'installed Node components; partial, not browser acceptance'
      : null,
    gap: scope[n].gap
  };
});
for (const f of [
  designFile,
  'scripts/verification/records/resources/record-resource-ledger-v3.mjs',
  'scripts/verification/resources/run-entry-parity-v3.mjs',
  'tests/fixtures/resources/profiles/entry-alpha9-rl04-profile-v3.json',
  ...Object.keys(prep.fixtures).map(f => 'tests/fixtures/resources/cases/' + f)
])
  files[f] = hash(await readFile(path.join(root, f)));
const logs = [];
for (const kind of ['prepare', 'capture']) {
  const f = '.workbuddy/alpha9-rl04-' + kind + '-20261117.log',
    bytes = await readFile(path.join(root, f));
  files[f] = hash(bytes);
  logs.push(f + '\n' + bytes.toString());
}
const record = {
  version: 1,
  date: '2026-11-18',
  candidate,
  clientHashes: artifact.hashes,
  rows,
  files,
  rl04: { prepare: prep, capture, network },
  components: { adapters, command: [process.execPath, ...testArgs], passed: 8, output: componentOutput },
  boundary:
    'Ledger attribution is not a rerun of linked browser reports. Node private-component tests are not browser/network/generated-facade acceptance. No complete RL/E/AC status promotion.'
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-rl-ledger-20261117');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(
  stem + '.txt',
  clean(logs.join('\n\n') + '\n\nINSTALLED NODE COMPONENTS\n' + componentOutput).trimEnd() + '\n'
);
console.log(
  JSON.stringify({ rules: rows.length, rl04: capture.result, http: network.requests.length, componentTests: 8 })
);
