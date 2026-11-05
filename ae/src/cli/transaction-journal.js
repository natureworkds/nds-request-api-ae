import { fail, isRecord, isLiteral } from './diagnostics.js';
import { projectPath, readDataFile, sha256 } from './local-files.js';
import { manifestPath, sharedFileKinds } from './generated-layout.js';
/** @typedef {import('./transaction-types.js').Journal} Journal */
const hashPattern = /^[a-f0-9]{64}$/u;
/** @param {unknown} value @returns {value is string|null} */
const hash = value => value === null || (typeof value === 'string' && hashPattern.test(value));
const shared = new Set([...Object.keys(sharedFileKinds), manifestPath]);
/** @param {Journal} journal */
export function journalPath(journal) {
  const filename =
    journal.operation === 'apply' && journal.sourceIds.length === 1
      ? journal.sourceIds[0]
      : `${journal.operation === 'generate' ? 'generate' : 'batch'}-${journal.transactionId}`;
  return `.nds-api/transactions/${filename}.json`;
}
/** @param {Journal} journal @param {string} path @param {string} role */
function allowed(journal, path, role) {
  const baseline = journal.sourceIds.some(id => path.startsWith(`.nds-api/baseline/${id}/`));
  const candidate = journal.sourceIds.some(
    id => path.startsWith(`.nds-api/candidates/${id}/`) || path.startsWith(`.nds-api/suggested/${id}/`)
  );
  const report = journal.sourceIds.some(id => path.startsWith(`.nds-api/reports/${id}/`));
  if (role === 'baseline')
    return (
      journal.operation === 'apply' &&
      baseline &&
      journal.sourceIds.some(id =>
        ['openapi.json', 'names.json', 'meta.json'].some(name => path === `.nds-api/baseline/${id}/${name}`)
      )
    );
  if (role === 'state') return ['pull', 'discard'].includes(journal.operation) && candidate;
  if (role === 'report') return journal.operation !== 'discard' && report;
  return (
    role === 'output' &&
    ['apply', 'generate'].includes(journal.operation) &&
    !path.startsWith('.nds-api/') &&
    (shared.has(path) || journal.outputRoots.some(root => path.startsWith(root + '/')))
  );
}
/** @param {unknown} value @returns {Journal} */
export function validateJournal(value) {
  const invalid = () =>
    fail('CLI_TRANSACTION_UNKNOWN', '事务记录的版本、范围或字段无法可靠识别；保留现场。', { stage: 'recovery' });
  const fields = [
    'batchVersion',
    'operation',
    'transactionId',
    'sourceIds',
    'outputRoots',
    'phase',
    'files',
    'readOnly',
    'cleanup',
    'installed'
  ];
  if (
    !isRecord(value) ||
    Object.keys(value).some(key => !fields.includes(key)) ||
    value.batchVersion !== 1 ||
    !isLiteral(value.operation, ['pull', 'apply', 'discard', 'generate']) ||
    typeof value.transactionId !== 'string' ||
    !/^[a-f0-9-]{36}$/u.test(value.transactionId) ||
    !Array.isArray(value.sourceIds) ||
    !value.sourceIds.length ||
    value.sourceIds.some(id => typeof id !== 'string' || !/^[a-z][a-z0-9-]*$/u.test(id)) ||
    new Set(value.sourceIds).size !== value.sourceIds.length ||
    !Array.isArray(value.outputRoots) ||
    value.outputRoots.some(root => typeof root !== 'string' || !root || root.startsWith('.nds-api/')) ||
    !isLiteral(value.phase, ['PREPARED', 'INSTALLING', 'BASELINE_COMMITTING', 'COMMITTED', 'CLEANUP']) ||
    !Array.isArray(value.files) ||
    !isRecord(value.readOnly) ||
    !Array.isArray(value.cleanup) ||
    !Array.isArray(value.installed)
  )
    invalid();
  const journal = /** @type {Journal} */ (value);
  if (journal.files.length > 10000 || journal.cleanup.length > 10000 || Object.keys(journal.readOnly).length > 10000)
    invalid();
  const paths = new Set();
  for (let index = 0; index < journal.files.length; index++) {
    const file = journal.files[index];
    if (
      !isRecord(file) ||
      Object.keys(file).some(key => !['path', 'role', 'oldSha256', 'newSha256', 'oldFile', 'newFile'].includes(key)) ||
      typeof file.path !== 'string' ||
      !allowed(journal, file.path, file.role) ||
      !hash(file.oldSha256) ||
      !hash(file.newSha256) ||
      (file.oldSha256 === null
        ? file.oldFile !== null
        : file.oldFile !== `.nds-api/transactions/data/${journal.transactionId}/old/${index}`) ||
      (file.newSha256 === null
        ? file.newFile !== null
        : file.newFile !== `.nds-api/transactions/data/${journal.transactionId}/new/${index}`) ||
      file.oldSha256 === file.newSha256 ||
      paths.has(file.path.toLowerCase())
    )
      invalid();
    paths.add(file.path.toLowerCase());
  }
  const all = [...paths].sort();
  if (all.some((path, index) => index > 0 && path.startsWith((all[index - 1] ?? '') + '/'))) invalid();
  for (const item of journal.cleanup)
    if (
      !isRecord(item) ||
      Object.keys(item).some(key => !['path', 'expectedSha256'].includes(key)) ||
      typeof item.path !== 'string' ||
      typeof item.expectedSha256 !== 'string' ||
      !hashPattern.test(item.expectedSha256) ||
      journal.operation !== 'apply' ||
      !journal.sourceIds.some(id => item.path.startsWith(`.nds-api/candidates/${id}/`))
    )
      invalid();
  if (
    new Set(journal.cleanup.map(item => item.path.toLowerCase())).size !== journal.cleanup.length ||
    journal.cleanup.some(item => Object.hasOwn(journal.readOnly, item.path))
  )
    invalid();
  for (const [path, expected] of Object.entries(journal.readOnly))
    if (!hash(expected) || paths.has(path.toLowerCase())) invalid();
  if (journal.installed.some(path => typeof path !== 'string' || !paths.has(path.toLowerCase()))) invalid();
  if (journal.operation !== 'apply' && journal.phase === 'BASELINE_COMMITTING') invalid();
  return journal;
}
/** @param {string} root @param {Journal} journal */
export async function validatePaths(root, journal) {
  for (const path of [
    ...journal.files.flatMap(file => [file.path, file.oldFile, file.newFile]),
    ...Object.keys(journal.readOnly),
    ...journal.cleanup.map(item => item.path)
  ].filter(path => path !== null))
    await projectPath(root, path);
}
/** @param {string} root @param {Readonly<Record<string,string|null>>} readOnly */
export async function assertReadOnly(root, readOnly) {
  for (const [path, expected] of Object.entries(readOnly)) {
    const bytes = await readDataFile(root, path);
    if ((bytes === null ? null : sha256(bytes)) !== expected)
      fail('CLI_INPUT_CHANGED', '只读输入已变化，停止提交或恢复；不会修改基线来修复。', {
        stage: 'recovery',
        pointer: path
      });
  }
}
