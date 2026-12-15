import { readFileSync, readdirSync, lstatSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { sha256 } from '../../foundation/local-files.js';

export class HostCheckUnavailable extends Error {}
/** @param {string} reason @returns {never} */
export function unavailable(reason) {
  throw new HostCheckUnavailable(reason);
}
const ignored = new Set(['.git', '.nds-api', 'node_modules', 'dist', 'coverage', 'artifacts']);
const sourceFile = /\.(?:[cm]?[jt]sx?|json|vue)$/iu;
const codeFile = /\.(?:[cm]?[jt]sx?|vue)$/iu;
/** @param {string} root @param {string} file */
export const inside = (root, file) =>
  file === root ||
  (!path.relative(root, file).startsWith('..' + path.sep) &&
    path.relative(root, file) !== '..' &&
    !path.isAbsolute(path.relative(root, file)));

/** Project input is frozen once; a link-free skeleton is used ONLY for TS glob matching.
 * Actual TS source and dependency reads use the same cache in both programs.
 * @param {string} root @param {string} mirror @param {readonly string[]} generated
 */
export function createHostSnapshot(root, mirror, generated) {
  const canonical = (/** @type {string} */ file) =>
    ts.sys.useCaseSensitiveFileNames ? path.resolve(file) : path.resolve(file).toLowerCase();
  root = path.resolve(root);
  const generatedSet = new Set(generated.map(file => canonical(path.join(root, file))));
  /** @type {Map<string,string>} */
  const project = new Map();
  /** @type {Set<string>} */
  const directories = new Set();
  let entries = 0;
  /** @param {string} directory @param {Map<string,string>} files */
  function scan(directory, files) {
    directories.add(canonical(directory));
    for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (++entries > 12000) unavailable('HOST_INPUT_LIMIT');
      if (ignored.has(entry.name)) continue;
      if (/[\\:\x00-\x1f\x7f]/u.test(entry.name)) unavailable('HOST_PATH_UNSUPPORTED');
      const file = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) unavailable('HOST_SOURCE_SYMLINK');
      if (entry.isDirectory()) scan(file, files);
      else if (entry.isFile() && sourceFile.test(entry.name) && !generatedSet.has(canonical(file)))
        files.set(canonical(file), file);
    }
  }
  scan(root, project);
  if (project.size > 5000) unavailable('HOST_INPUT_LIMIT');
  mkdirSync(mirror, { recursive: true });
  for (const file of project.values()) {
    const target = path.join(mirror, path.relative(root, file));
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, '');
  }
  const library = path.dirname(ts.getDefaultLibFilePath({}));
  const dependencyRoot = path.join(root, 'node_modules');
  /** @type {Map<string,{file:string,text:string|undefined,hash:string|null}>} */
  const reads = new Map();
  /** @type {Map<string,boolean>} */
  const existence = new Map();
  /** @type {Map<string,{file:string,exists:boolean,names?:string[]}>} */
  const folderReads = new Map();
  let bytes = 0;
  const dependency = (/** @type {string} */ file) => inside(dependencyRoot, file) || inside(library, file);
  /** @param {string} directory */
  const folder = directory => {
    const key = canonical(directory);
    if (!folderReads.has(key)) folderReads.set(key, { file: directory, exists: ts.sys.directoryExists(directory) });
    return folderReads.get(key);
  };
  /** @param {string} file */
  const fileExists = file => {
    file = path.resolve(file);
    const key = canonical(file);
    if (project.has(key)) return true;
    if (!dependency(file)) return false;
    if (!existence.has(key)) {
      if (existence.size > 20000) unavailable('HOST_INPUT_LIMIT');
      existence.set(key, ts.sys.fileExists(file));
    }
    return existence.get(key) ?? false;
  };
  /** @param {string} file */
  const readFile = file => {
    file = path.resolve(file);
    const key = canonical(file);
    if (reads.has(key)) return reads.get(key)?.text;
    if (!inside(root, file) && !dependency(file)) return undefined;
    if (!fileExists(file)) {
      reads.set(key, { file, text: undefined, hash: null });
      return undefined;
    }
    const target = project.get(key) ?? file;
    const stat = lstatSync(target);
    if (stat.size > 4 * 1024 * 1024 || bytes + stat.size > 64 * 1024 * 1024) unavailable('HOST_INPUT_LIMIT');
    const content = readFileSync(target);
    if (content.length > 4 * 1024 * 1024 || bytes + content.length > 64 * 1024 * 1024) unavailable('HOST_INPUT_LIMIT');
    bytes += content.length;
    const text = new TextDecoder('utf-8', { fatal: true }).decode(content);
    reads.set(key, { file: target, text, hash: sha256(content) });
    return text;
  };
  for (const file of project.values()) if (codeFile.test(file)) readFile(file);
  /** @type {import('typescript').ParseConfigHost} */
  const parseHost = {
    useCaseSensitiveFileNames: ts.sys.useCaseSensitiveFileNames,
    fileExists,
    readFile,
    readDirectory(directory, extensions, excludes, includes, depth) {
      if (!inside(root, path.resolve(directory))) unavailable('HOST_CONFIG_EXTERNAL_ROOT');
      const mapPattern = (/** @type {string} */ pattern) => {
        const normalized = pattern.replaceAll('\\', '/');
        if (
          (/^[A-Za-z]:/u.test(normalized) && !path.isAbsolute(normalized)) ||
          !inside(root, path.resolve(directory, normalized))
        )
          unavailable('HOST_CONFIG_EXTERNAL_ROOT');
        return path.isAbsolute(normalized) ? path.join(mirror, path.relative(root, normalized)) : normalized;
      };
      return ts.sys
        .readDirectory(
          path.join(mirror, path.relative(root, directory)),
          extensions,
          excludes?.map(mapPattern),
          includes.map(mapPattern),
          depth
        )
        .map(file => path.join(root, path.relative(mirror, file)));
    }
  };
  /** @param {string} config */
  function parse(config) {
    // Only JSON/JSONC configs are read, never plugins or host modules.
    const configRead = (/** @type {string} */ file) => {
      const text = readFile(file);
      if (text !== undefined) {
        const value = ts.parseConfigFileTextToJson(file, text);
        if (value.error || !value.config || typeof value.config !== 'object') unavailable('HOST_CONFIG_INVALID');
        if (
          value.config.references?.length ||
          value.config.compilerOptions?.plugins?.length ||
          value.config.vueCompilerOptions ||
          value.config.angularCompilerOptions
        )
          unavailable('HOST_CONFIG_UNSUPPORTED');
      }
      return text;
    };
    const parsed = ts.getParsedCommandLineOfConfigFile(
      path.join(root, config),
      { noEmit: true, incremental: false, composite: false },
      {
        ...parseHost,
        readFile: configRead,
        getCurrentDirectory: () => root,
        onUnRecoverableConfigFileDiagnostic: () => unavailable('HOST_CONFIG_INVALID')
      },
      undefined,
      undefined,
      [{ extension: '.vue', isMixedContent: true, scriptKind: ts.ScriptKind.Deferred }]
    );
    if (!parsed || parsed.errors.length) unavailable('HOST_CONFIG_INVALID');
    const files = parsed.fileNames.filter(file => !generatedSet.has(canonical(file)));
    if (!files.length) unavailable('HOST_SOURCES_MISSING');
    if (files.some(file => !inside(root, file))) unavailable('HOST_CONFIG_EXTERNAL_ROOT');
    if (files.some(file => file.endsWith('.vue'))) unavailable('HOST_VUE_CHECKER_PENDING');
    return { ...parsed, fileNames: files };
  }
  return {
    root,
    canonical,
    parse,
    readFile,
    fileExists,
    directoryExists: (/** @type {string} */ directory) =>
      directories.has(canonical(directory)) || (dependency(directory) && !!folder(directory)?.exists),
    getDirectories: (/** @type {string} */ directory) => {
      if (!dependency(directory))
        return [...directories]
          .filter(file => path.dirname(file) === canonical(directory))
          .map(file => path.basename(file));
      const record = folder(directory);
      if (!record) return [];
      record.names ??= record.exists ? ts.sys.getDirectories(directory).sort() : [];
      if (record.names.length > 10000) unavailable('HOST_INPUT_LIMIT');
      return record.names;
    },
    readDirectory: parseHost.readDirectory,
    assertCurrent() {
      const now = new Map();
      entries = 0;
      scan(root, now);
      if (JSON.stringify([...now.keys()].sort()) !== JSON.stringify([...project.keys()].sort()))
        unavailable('HOST_INPUT_CHANGED');
      for (const { file, hash } of reads.values()) {
        const current = ts.sys.fileExists(file) ? sha256(readFileSync(file)) : null;
        if (hash !== current) unavailable('HOST_INPUT_CHANGED');
      }
      for (const [file, exists] of existence) if (ts.sys.fileExists(file) !== exists) unavailable('HOST_INPUT_CHANGED');
      for (const { file, exists, names } of folderReads.values()) {
        if (
          ts.sys.directoryExists(file) !== exists ||
          (names && JSON.stringify(exists ? ts.sys.getDirectories(file).sort() : []) !== JSON.stringify(names))
        )
          unavailable('HOST_INPUT_CHANGED');
      }
    },
    digest() {
      return sha256(
        JSON.stringify(
          [...reads.values()]
            .map(({ file, hash }) => [
              inside(root, file)
                ? path.relative(root, file).replaceAll('\\', '/')
                : 'typescript-lib/' + path.basename(file),
              hash
            ])
            .sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1))
        )
      );
    }
  };
}
