import { parentPort, workerData } from 'node:worker_threads';
import path from 'node:path';
import ts from 'typescript';
import { createHostSnapshot, HostCheckUnavailable, unavailable } from './host-snapshot.js';
import { attributeDiagnostics } from './host-attribution.js';

/** @param {import('./host-impact-types.js').HostWorkerInput} input @returns {import('./host-impact-types.js').HostImpact} */
export function inspectHost(input) {
  const generatedPaths = [...new Set([...Object.keys(input.before), ...Object.keys(input.after)])];
  const snapshot = createHostSnapshot(input.root, input.mirror, generatedPaths);
  const config = snapshot.parse(input.config);
  const generated = new Set(generatedPaths.map(file => snapshot.canonical(path.join(snapshot.root, file))));
  /** @param {Record<string,string>} view */
  const build = view => {
    const overlay = new Map(
      Object.entries(view).map(([file, text]) => [snapshot.canonical(path.join(snapshot.root, file)), text])
    );
    const overlayDirectories = new Set();
    for (const file of overlay.keys())
      for (
        let directory = path.dirname(file);
        directory !== path.dirname(directory);
        directory = path.dirname(directory)
      )
        overlayDirectories.add(snapshot.canonical(directory));
    const readFile = (/** @type {string} */ file) =>
      generated.has(snapshot.canonical(file)) ? overlay.get(snapshot.canonical(file)) : snapshot.readFile(file);
    const host = ts.createCompilerHost(config.options, true);
    host.readFile = readFile;
    host.fileExists = file =>
      generated.has(snapshot.canonical(file)) ? overlay.has(snapshot.canonical(file)) : snapshot.fileExists(file);
    host.directoryExists = directory =>
      overlayDirectories.has(snapshot.canonical(directory)) || snapshot.directoryExists(directory);
    host.getDirectories = snapshot.getDirectories;
    host.readDirectory = (...args) => [...snapshot.readDirectory(...args)];
    host.getCurrentDirectory = () => snapshot.root;
    host.realpath = file => path.resolve(file);
    host.trace = () => {};
    host.writeFile = () => unavailable('HOST_EMIT_FORBIDDEN');
    host.getSourceFile = (file, languageVersion) => {
      const text = readFile(file);
      return text === undefined ? undefined : ts.createSourceFile(file, text, languageVersion, true);
    };
    const program = ts.createProgram({ rootNames: config.fileNames, options: config.options, host });
    if (program.getOptionsDiagnostics().length) unavailable('HOST_COMPILER_OPTIONS_UNSUPPORTED');
    if (program.getSourceFiles().some(file => /(?:from\s*|import\s*\()\s*['"][^'"]+\.vue['"]/u.test(file.text)))
      unavailable('HOST_VUE_CHECKER_PENDING');
    return {
      program,
      diagnostics: ts.getPreEmitDiagnostics(program).filter(item => item.category === ts.DiagnosticCategory.Error)
    };
  };
  const before = build(input.before),
    after = build(input.after);
  const result = attributeDiagnostics(
    before.diagnostics,
    after.diagnostics,
    after.program,
    snapshot.root,
    generated,
    snapshot.canonical
  );
  const unchecked = after.program.getRootFileNames().some(file => {
    const text = snapshot.readFile(file) ?? '';
    return (
      /@ts-nocheck\b/u.test(text) ||
      (/\.[cm]?jsx?$/iu.test(file) && !config.options.checkJs && !/@ts-check\b/u.test(text))
    );
  });
  const unresolved = after.diagnostics.some(item => [2307, 2688, 6053, 2318].includes(item.code));
  if (unresolved)
    result.issues.push({
      scope: 'client',
      level: 'warning',
      code: 'HOST_TYPECHECK_UNAVAILABLE',
      message: 'HOST_DEPENDENCY_TYPES_UNRESOLVED：宿主模块或类型声明未完整解析，已保留可用诊断，不证明全部调用兼容。'
    });
  if (unchecked)
    result.issues.push({
      scope: 'client',
      level: 'warning',
      code: 'HOST_TYPECHECK_UNAVAILABLE',
      message: 'HOST_UNCHECKED_SOURCE：宿主含关闭类型检查的源码，不能证明其调用兼容。'
    });
  snapshot.assertCurrent();
  return {
    scope: 'project',
    status: result.counts.unattributed || unchecked || unresolved ? 'partial' : 'complete',
    engine: 'typescript',
    version: ts.version,
    config: input.config,
    inputSha256: snapshot.digest(),
    fileCount: config.fileNames.length,
    counts: result.counts,
    shown: result.issues.length,
    issues: result.issues
  };
}

if (parentPort) {
  try {
    parentPort.postMessage(inspectHost(/** @type {import('./host-impact-types.js').HostWorkerInput} */ (workerData)));
  } catch (error) {
    parentPort.postMessage({
      unavailable: error instanceof HostCheckUnavailable ? error.message : 'HOST_CHECK_FAILED'
    });
  }
}
