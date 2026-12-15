import path from 'node:path';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import ts from 'typescript';
import { sha256 } from '../../foundation/local-files.js';
import { stableJSON } from '../../sources/source-normalize.js';
export class ClientTypeUnavailable extends Error {}
/** @param {string} reason @returns {never} */
export const unavailable = reason => {
  throw new ClientTypeUnavailable(reason);
};
export const compilerOptions = Object.freeze({
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  strict: true,
  noEmit: true,
  skipLibCheck: false,
  types: [],
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts']
});
/** One program for both frozen byte trees. Reads only overlay, host node_modules and TS libraries.
 * No host config, plugins, project scanning, module execution or generated-file writes.
 * @param {import('./client-type-types.js').ClientTypeInput} input
 */
export function clientTypeProgram(input) {
  const root = path.resolve(input.root);
  const normalize = (/** @type {string} */ file) =>
    ts.sys.useCaseSensitiveFileNames ? path.resolve(file) : path.resolve(file).toLowerCase();
  const prefix = path.join(root, '.nds-api', 'client-types-virtual');
  /** @type {Map<string,string>} */
  const overlay = new Map();
  /** @type {string[]} */
  const sourceNames = [];
  /** @type {Map<string,string>} */
  const relativeNames = new Map();
  const folders = new Set();
  /** @param {'before'|'after'} side @param {string} file */
  const filename = (side, file) => path.join(prefix, side, file);
  for (const side of /** @type {const} */ (['before', 'after']))
    for (const [file, text] of Object.entries(input[side])) {
      if (
        path.posix.isAbsolute(file) ||
        /^[A-Za-z]:/u.test(file) ||
        !file.endsWith('.ts') ||
        file
          .split('/')
          .some(part => ['', '..', '.', 'node_modules', '.nds-api', '.git'].includes(part.toLowerCase())) ||
        /[\\\x00-\x1f]/u.test(file)
      )
        unavailable('CLIENT_TYPE_PATH_INVALID');
      const target = filename(side, file);
      overlay.set(normalize(target), text);
      sourceNames.push(target);
      relativeNames.set(normalize(target), file);
      for (let dir = path.dirname(target); dir !== path.dirname(dir); dir = path.dirname(dir))
        folders.add(normalize(dir));
    }
  const lib = path.dirname(ts.getDefaultLibFilePath(compilerOptions)),
    dependencies = path.join(root, 'node_modules');
  const inside = (/** @type {string} */ parent, /** @type {string} */ file) =>
    file === parent || file.startsWith(parent + path.sep);
  const allowed = (/** @type {string} */ file) =>
    inside(normalize(dependencies), normalize(file)) || inside(normalize(lib), normalize(file));
  /** @type {Map<string,{file:string,text:string,hash:string}>} */
  const cache = new Map();
  let bytes = 0;
  const readFile = (/** @type {string} */ file) => {
    const key = normalize(file);
    if (overlay.has(key)) return overlay.get(key);
    if (!allowed(file)) return undefined;
    if (cache.has(key)) return cache.get(key)?.text;
    if (!ts.sys.fileExists(file)) return undefined;
    const actual = realpathSync(file),
      stat = lstatSync(actual);
    if (!stat.isFile() || stat.size > 4 * 1024 * 1024 || bytes + stat.size > 64 * 1024 * 1024 || cache.size >= 10000)
      unavailable('CLIENT_TYPE_DEPENDENCY_LIMIT');
    const data = readFileSync(actual);
    bytes += data.length;
    if (bytes > 64 * 1024 * 1024) unavailable('CLIENT_TYPE_DEPENDENCY_LIMIT');
    const text = new TextDecoder('utf-8', { fatal: true }).decode(data);
    cache.set(key, { file: actual, text, hash: sha256(data) });
    return text;
  };
  const host = ts.createCompilerHost(compilerOptions, true);
  host.readFile = readFile;
  host.fileExists = file => overlay.has(normalize(file)) || (allowed(file) && ts.sys.fileExists(file));
  host.directoryExists = file => folders.has(normalize(file)) || (allowed(file) && ts.sys.directoryExists(file));
  host.getDirectories = file => (allowed(file) ? ts.sys.getDirectories(file) : []);
  host.getCurrentDirectory = () => root;
  host.realpath = file => path.resolve(file); // Both views resolve the same dependency symbol identities.
  host.trace = () => {};
  host.writeFile = () => unavailable('CLIENT_TYPE_EMIT_FORBIDDEN');
  host.getSourceFile = (file, language) => {
    const text = readFile(file);
    return text === undefined ? undefined : ts.createSourceFile(file, text, language, true);
  };
  const program = ts.createProgram({ rootNames: sourceNames, options: compilerOptions, host });
  const errors = ts.getPreEmitDiagnostics(program).filter(item => item.category === ts.DiagnosticCategory.Error);
  if (errors.length)
    unavailable(
      errors.some(error => error.file && inside(path.join(prefix, 'before'), error.file.fileName))
        ? 'CLIENT_TYPE_FORMAL_INVALID'
        : 'CLIENT_TYPE_DEPENDENCY_UNRESOLVED'
    );
  const checker = program.getTypeChecker();
  /** @param {'before'|'after'} side @param {string} file */
  const module = (side, file) => {
    const source = program.getSourceFile(filename(side, file)),
      symbol = source && checker.getSymbolAtLocation(source);
    if (!source || !symbol) return unavailable('CLIENT_TYPE_MODULE_UNAVAILABLE');
    return { source, exports: new Map(checker.getExportsOfModule(symbol).map(symbol => [symbol.getName(), symbol])) };
  };
  return {
    program,
    checker,
    module,
    filename,
    overlay,
    prefix,
    relative: (/** @type {string} */ file) => relativeNames.get(normalize(file)),
    probes(/** @type {string} */ text) {
      const file = path.join(prefix, 'consumer-probes.ts');
      overlay.set(normalize(file), text);
      const next = ts.createProgram({
        rootNames: [...sourceNames, file],
        options: compilerOptions,
        host,
        oldProgram: program
      });
      return next.getSemanticDiagnostics(next.getSourceFile(file));
    },
    dependency: (/** @type {ts.Declaration} */ declaration) =>
      !inside(normalize(prefix), normalize(declaration.getSourceFile().fileName)),
    digest() {
      for (const [logical, value] of cache)
        if (
          normalize(realpathSync(logical)) !== normalize(value.file) ||
          sha256(readFileSync(value.file)) !== value.hash
        )
          unavailable('CLIENT_TYPE_DEPENDENCY_CHANGED');
      return sha256(
        stableJSON(
          [...cache]
            .map(([file, value]) => [
              inside(normalize(lib), file)
                ? 'typescript-lib/' + path.basename(file)
                : path.relative(normalize(root), file).replaceAll('\\', '/'),
              value.hash
            ])
            .sort()
        )
      );
    }
  };
}
