import { open, realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { fail } from '../foundation/diagnostics.js';
import { referenceDocumentId } from '../model/source-identity.js';

/** @typedef {import('./source-config.js').SourceConfig} SourceConfig */
const budget = Object.freeze({
  bytesPerDocument: 10 * 1024 * 1024,
  totalBytes: 25 * 1024 * 1024,
  documents: 64,
  timeoutMs: 15000,
  redirectHops: 3
});
const redirects = new Set([301, 302, 303, 307, 308]);

/** @param {string} root @param {SourceConfig} source @param {NodeJS.ProcessEnv} [environment] */
export async function createSourceReader(root, source, environment = process.env) {
  const context = { sourceId: source.id, stage: 'reading' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), budget.timeoutMs);
  /** @type {Map<string, Promise<{uri:string,bytes:Buffer,sha256:string,documentId:string}>>} */
  const documents = new Map();
  /** @type {Map<string,{uri:string,bytes:Buffer,sha256:string,documentId:string}>} */
  const representations = new Map();
  /** @type {Map<string,string>} */
  const identities = new Map();
  let rootRepresentation = '';
  let totalBytes = 0;
  let documentCount = 0;
  const rootUri =
    source.spec.type === 'url' ? source.spec.url : pathToFileURL(path.resolve(root, source.spec.path ?? '')).href;
  if (!rootUri) fail('CONFIG_INVALID', '缺少来源地址。', context);
  const credentialOrigin = source.spec.type === 'url' ? new URL(rootUri).origin : undefined;
  /** @type {string | undefined} */
  let fileBoundary;
  if (source.spec.type === 'file') {
    try {
      const actualRoot = await realpath(root);
      const requested = await realpath(fileURLToPath(rootUri));
      if (!inside(actualRoot, requested)) fail('SOURCE_ACCESS_DENIED', '本地规范必须位于宿主工程中。', context);
      fileBoundary = path.dirname(requested);
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof Error && error.name === 'CliError') throw error;
      fail('SOURCE_READ_FAILED', '本地规范不存在或不能读取。', context);
    }
  }
  const headers = new Headers();
  for (const [name, variable] of Object.entries(source.spec.headersEnv)) {
    const value = environment[variable];
    if (value === undefined || value === '') {
      clearTimeout(timer);
      fail('SOURCE_ENV_MISSING', `缺少下载所需的环境变量 ${variable}。`, context);
    }
    try {
      headers.set(name, value);
    } catch {
      clearTimeout(timer);
      fail('SOURCE_HEADER_INVALID', '下载头包含无效值。', context);
    }
  }
  /** @param {string} uri */
  async function authorize(uri) {
    let url;
    try {
      url = new URL(uri);
    } catch {
      fail('SOURCE_REF_UNSUPPORTED', '引用地址无效。', context);
    }
    url.hash = '';
    if (url.username || url.password) fail('SOURCE_ACCESS_DENIED', '禁止文档地址携带用户信息。', context);
    if (url.protocol === 'file:') {
      if (!fileBoundary || url.search) fail('SOURCE_ACCESS_DENIED', '此来源未授权访问本地文件。', context);
      let actual;
      try {
        actual = await realpath(fileURLToPath(url));
      } catch {
        fail('SOURCE_READ_FAILED', '引用文件不存在或不能读取。', context);
      }
      if (!inside(fileBoundary, actual)) fail('SOURCE_ACCESS_DENIED', '引用超出规范所在目录。', context);
      return pathToFileURL(actual).href;
    }
    if (!['http:', 'https:'].includes(url.protocol) || !credentialOrigin || url.origin !== credentialOrigin)
      fail('SOURCE_ACCESS_DENIED', '引用未获得此远端 origin 的读取授权。', context);
    return url.href;
  }
  /** @param {Uint8Array} chunk */
  function account(chunk) {
    totalBytes += chunk.byteLength;
    if (totalBytes > budget.totalBytes) fail('SOURCE_RESOURCE_LIMIT', '规范及引用的总读取字节超限。', context);
  }
  /** @param {string} uri */
  async function readBytes(uri) {
    if (controller.signal.aborted) fail('SOURCE_TIMEOUT', '读取规范的总时间预算已耗尽。', context);
    if (uri.startsWith('file:')) {
      const handle = await open(fileURLToPath(uri), 'r');
      try {
        const stat = await handle.stat();
        if (!stat.isFile() || stat.size > budget.bytesPerDocument)
          fail('SOURCE_RESOURCE_LIMIT', '规范不是普通文件或单文件字节超限。', context);
        const chunks = [];
        let length = 0;
        for await (const chunk of handle.createReadStream({ autoClose: false, signal: controller.signal })) {
          length += chunk.length;
          account(chunk);
          if (length > budget.bytesPerDocument) fail('SOURCE_RESOURCE_LIMIT', '单个规范读取字节超限。', context);
          chunks.push(chunk);
        }
        return { uri, bytes: Buffer.concat(chunks) };
      } finally {
        await handle.close();
      }
    }
    const chainOrigin = new URL(uri).origin;
    const seen = new Set();
    let current = uri;
    for (let hop = 0; ; hop++) {
      current = await authorize(current);
      if (seen.has(current)) fail('SOURCE_REDIRECT_LOOP', '文档重定向形成循环。', context);
      seen.add(current);
      const requestHeaders = new URL(current).origin === credentialOrigin ? headers : undefined;
      const response = await fetch(current, {
        ...(requestHeaders !== undefined ? { headers: requestHeaders } : {}),
        redirect: 'manual',
        signal: controller.signal
      });
      if (redirects.has(response.status)) {
        const location = response.headers.get('location');
        await response.body?.cancel();
        if (source.spec.redirects !== 'same-origin')
          fail('SOURCE_REDIRECT_BLOCKED', '来源默认拒绝文档重定向；请直接配置最终 URL。', context);
        if (!location || hop >= budget.redirectHops)
          fail('SOURCE_REDIRECT_BLOCKED', '重定向缺少目标或跳数超限。', context);
        let next;
        try {
          next = new URL(location, current);
        } catch {
          fail('SOURCE_REDIRECT_BLOCKED', '重定向目标无效。', context);
        }
        next.hash = '';
        if (
          next.origin !== chainOrigin ||
          next.username ||
          next.password ||
          !['http:', 'https:'].includes(next.protocol)
        )
          fail('SOURCE_REDIRECT_BLOCKED', '文档重定向超出已授权的同源读取链。', context);
        current = next.href;
        continue;
      }
      if (!response.ok) {
        await response.body?.cancel();
        fail('SOURCE_HTTP_ERROR', `文档读取返回 HTTP ${response.status}。`, context);
      }
      const reader = response.body?.getReader();
      if (!reader) return { uri: current, bytes: Buffer.alloc(0) };
      const chunks = [];
      let length = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          account(value);
          length += value.byteLength;
          if (length > budget.bytesPerDocument) fail('SOURCE_RESOURCE_LIMIT', '单个规范读取字节超限。', context);
          chunks.push(Buffer.from(value));
        }
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
      }
      return { uri: current, bytes: Buffer.concat(chunks) };
    }
  }
  /** @param {string} uri */
  async function read(uri) {
    const authorized = await authorize(uri);
    let task = documents.get(authorized);
    if (!task) {
      if (++documentCount > budget.documents) fail('SOURCE_RESOURCE_LIMIT', '规范引用文档数超限。', context);
      const isRoot = documentCount === 1;
      task = readBytes(authorized).then(value => {
        const sha256 = createHash('sha256').update(value.bytes).digest('hex');
        if (isRoot) rootRepresentation = value.uri;
        const documentId =
          value.uri === rootRepresentation ? `source:${source.id}` : referenceDocumentId(value.uri, rootRepresentation);
        const previous = representations.get(value.uri);
        if (previous && previous.sha256 !== sha256)
          fail('SOURCE_DOCUMENT_CHANGED', '同一最终文档在本次读取中返回不同内容，不能混合冻结。', context);
        if (identities.has(documentId) && identities.get(documentId) !== value.uri)
          fail('SOURCE_REF_AMBIGUOUS', '不同文档的稳定标识冲突，不能合并。', context);
        identities.set(documentId, value.uri);
        const result = previous ?? { ...value, sha256, documentId };
        representations.set(value.uri, result);
        documents.set(value.uri, Promise.resolve(result));
        return result;
      });
      documents.set(authorized, task);
    }
    try {
      return await task;
    } catch (error) {
      if (error instanceof Error && error.name === 'CliError') throw error;
      fail(
        controller.signal.aborted ? 'SOURCE_TIMEOUT' : 'SOURCE_READ_FAILED',
        controller.signal.aborted ? '读取规范的总时间预算已耗尽。' : '读取规范失败；底层 URL 和凭据未写入诊断。',
        context
      );
    }
  }
  return {
    read,
    rootUri,
    close() {
      clearTimeout(timer);
      controller.abort();
    },
    budget
  };
}

/** @param {string} parent @param {string} child */
function inside(parent, child) {
  return child === parent || child.startsWith(parent + path.sep);
}
