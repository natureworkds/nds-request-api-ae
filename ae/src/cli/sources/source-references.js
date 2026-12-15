import { fail, escapePointer, isRecord } from '../foundation/diagnostics.js';
import { parseDocumentBytes } from '../foundation/document-parser.js';
import { walkReferences, resolvePointer } from '../model/schema-walk.js';
import { frozenReference, referenceTargetKey } from '../model/source-identity.js';

/** @typedef {{ uri:string,documentId:string,document:Record<string,unknown>,sha256:string }} Entry */
/** @typedef {{entry:Entry,node:Record<string,unknown>,pointer:string,base:string}} Resource */
/** @param {Record<string,unknown>} root @param {Awaited<ReturnType<import('./source-reader.js').createSourceReader>>} reader @param {{uri:string,documentId:string,sha256:string}} initial @param {string} sourceId */
export async function freezeReferences(root, reader, initial, sourceId) {
  /** @type {Map<string,Entry>} */
  const documents = new Map();
  /** @type {Map<string,Resource>} */
  const resources = new Map();
  /** @type {Map<string,Resource>} */
  const anchors = new Map();
  /** @type {WeakMap<object,{pointer:string,base:string}>} */
  const nodeLocations = new WeakMap();
  /** @type {Record<string,unknown>} */
  const external = Object.create(null);
  /** @type {Record<string,Record<string,unknown>>} */
  const hoisted = Object.create(null);
  /** @type {Record<string,{documentId:string,pointer:string}>} */
  const locations = Object.create(null);
  const canonical = structuredClone(root);
  const swagger = root.swagger === '2.0';
  const rootEntry = { ...initial, document: root };
  const frames = [{ entry: rootEntry, originalPointer: '', prefix: '', output: canonical, base: initial.uri }];
  /** @type {Map<string,string>} */
  const targets = new Map();
  const context = { sourceId, stage: 'references' };
  let visited = 0;
  if (Object.hasOwn(root, 'x-nds-api-resources'))
    fail('SOURCE_FIELD_RESERVED', '输入不能占用 AE 冻结资源扩展名。', context);
  /** @param {Entry} entry */
  async function index(entry) {
    documents.set(entry.uri, entry);
    resources.set(entry.uri, { entry, node: entry.document, pointer: '', base: entry.uri });
    await walkReferences(
      entry.document,
      (node, pointer, base, parentBase) => {
        nodeLocations.set(node, { pointer, base: parentBase });
        if (typeof node.$id === 'string') {
          const url = new URL(base);
          if (url.username || url.password || url.hash)
            fail('SOURCE_REF_UNSUPPORTED', 'schema $id 不能包含用户信息或 fragment。', { ...context, pointer });
          const previous = resources.get(base);
          if (previous && previous.node !== node)
            fail('SOURCE_REF_AMBIGUOUS', '多个 schema 声明了同一资源标识。', { ...context, pointer });
          resources.set(base, { entry, node, pointer, base: parentBase });
        }
        if (typeof node.$anchor === 'string') {
          if (!/^[A-Za-z_][-A-Za-z0-9._]*$/u.test(node.$anchor))
            fail('SOURCE_REF_UNSUPPORTED', '$anchor 名称无效。', { ...context, pointer });
          const key = `${base.split('#')[0]}#${node.$anchor}`;
          if (anchors.has(key)) fail('SOURCE_REF_AMBIGUOUS', '同一资源中 anchor 重复。', { ...context, pointer });
          anchors.set(key, { entry, node, pointer, base: parentBase });
        }
      },
      entry.uri
    );
  }
  await index(rootEntry);
  for (let cursor = 0; cursor < frames.length; cursor++) {
    const frame = frames[cursor];
    if (!frame) continue;
    await walkReferences(
      frame.output,
      async (node, pointer, base) => {
        if (++visited > 500000 || frames.length > 1024)
          fail('SOURCE_RESOURCE_LIMIT', '冻结引用图的节点或目标数量超限。', context);
        locations[frame.prefix + pointer] = {
          documentId: frame.entry.documentId,
          pointer: frame.originalPointer + pointer
        };
        if (node.$dynamicRef !== undefined || node.$recursiveRef !== undefined)
          fail('SOURCE_REF_UNSUPPORTED', '动态引用不能由当前冻结器可靠转换。', { ...context, pointer });
        if (node.$ref === undefined) return;
        if (typeof node.$ref !== 'string')
          fail('SOURCE_REF_UNSUPPORTED', '$ref 必须为字符串。', { ...context, pointer });
        let target;
        try {
          target = new URL(node.$ref, base);
        } catch {
          fail('SOURCE_REF_UNSUPPORTED', '引用无法按所属资源的基址解析。', { ...context, pointer });
        }
        const fragment = target.hash;
        let decodedFragment;
        try {
          decodedFragment = decodeURIComponent(fragment.slice(1));
        } catch {
          fail('SOURCE_REF_UNRESOLVED', '引用片段编码无效。', { ...context, pointer });
        }
        target.hash = '';
        let resource = resources.get(target.href);
        if (!resource) {
          const data = await reader.read(target.href);
          if (!documents.has(data.uri))
            await index({
              ...data,
              document: parseDocumentBytes(data.bytes, { sourceId, documentId: data.documentId })
            });
          resource = resources.get(data.uri);
          if (resource) resources.set(target.href, resource);
        }
        if (!resource) fail('SOURCE_REF_UNRESOLVED', '无法找到引用的冻结资源。', { ...context, pointer });
        let resolvedPointer;
        /** @type {unknown} */
        let resolved;
        if (decodedFragment && !decodedFragment.startsWith('/')) {
          let anchor;
          anchor = anchors.get(`${target.href}#${decodedFragment}`);
          if (!anchor) fail('SOURCE_REF_UNRESOLVED', '引用的 anchor 不存在。', { ...context, pointer });
          resource = anchor;
          resolvedPointer = anchor.pointer;
          resolved = anchor.node;
        } else {
          resolved = resolvePointer(resource.node, fragment);
          if (resolved === undefined)
            fail('SOURCE_REF_UNRESOLVED', '引用的 JSON Pointer 不存在。', {
              ...context,
              documentId: frame.entry.documentId,
              pointer
            });
          resolvedPointer = resource.pointer + decodedFragment;
        }
        let outputPointer = resolvedPointer;
        if (resource.entry !== rootEntry) {
          const identity = `${resource.entry.documentId}#${resolvedPointer}`;
          const existing = targets.get(identity);
          if (existing) outputPointer = existing;
          else {
            const key = referenceTargetKey(resource.entry.documentId, resolvedPointer);
            outputPointer = `/x-nds-api-resources/${key}`;
            if (swagger) {
              let section;
              if (
                /\/(?:definitions|schema|properties|items|allOf|additionalProperties)(?:\/|$)/u.test(
                  frame.originalPointer + pointer
                ) ||
                frame.prefix.startsWith('/definitions/')
              )
                section = 'definitions';
              else if (
                /\/parameters\/[^/]+$/u.test(frame.originalPointer + pointer) ||
                frame.prefix.startsWith('/parameters/')
              )
                section = 'parameters';
              else if (
                /\/responses\/[^/]+$/u.test(frame.originalPointer + pointer) ||
                frame.prefix.startsWith('/responses/')
              )
                section = 'responses';
              if (!section)
                fail('SOURCE_CONVERSION_FAILED', 'Swagger 外部引用位置尚不能安全转换；保留原输入，拒绝丢失语义。', {
                  ...context,
                  pointer
                });
              const name = `NdsExternal${key.slice('target-'.length)}`;
              const originalContainer = canonical[section];
              if (isRecord(originalContainer) && Object.hasOwn(originalContainer, name))
                fail('SOURCE_CONVERSION_FAILED', 'Swagger 外部引用生成名与原声明冲突。', { ...context, pointer });
              const container = (hoisted[section] ??= Object.create(null));
              outputPointer = `/${section}/${name}`;
              container[name] = structuredClone(resolved);
            }
            targets.set(identity, outputPointer);
            external[key] = swagger ? resolvePointer(hoisted, '#' + outputPointer) : structuredClone(resolved);
            const output = external[key];
            if (isRecord(output))
              frames.push({
                entry: resource.entry,
                originalPointer: resolvedPointer,
                prefix: outputPointer,
                output,
                base: isRecord(resolved) ? (nodeLocations.get(resolved)?.base ?? resource.base) : resource.base
              });
          }
        }
        node.$ref = frozenReference(sourceId, outputPointer);
      },
      frame.base
    );
  }
  if (!swagger && Object.keys(external).length) canonical['x-nds-api-resources'] = external;
  for (const [section, values] of Object.entries(hoisted)) {
    const original = canonical[section];
    canonical[section] = { ...(isRecord(original) ? original : {}), ...values };
  }
  return {
    canonical,
    locations,
    dependencies: [...new Set(documents.values())]
      .map(entry => ({
        documentId: entry.documentId,
        sha256: entry.sha256
      }))
      .sort((a, b) => (a.documentId < b.documentId ? -1 : a.documentId > b.documentId ? 1 : 0)),
    referenceProfile: 'local-logical-uri-v2'
  };
}

/** The generator view is local; canonical keeps original identifiers and servers.
 * @param {Record<string,unknown>} canonical @param {string} sourceId
 */
export async function localReferenceView(canonical, sourceId) {
  const view = structuredClone(canonical);
  const prefix = `urn:nds-api:source:${sourceId}`;
  /** @param {unknown} value @param {string} pointer */
  async function transform(value, pointer) {
    await walkReferences(
      value,
      (node, location) => {
        if (typeof node.$ref === 'string') {
          if (!node.$ref.startsWith(prefix + '#'))
            fail('SOURCE_SNAPSHOT_INVALID', '冻结快照包含未经解析的引用。', { sourceId, pointer: pointer + location });
          node.$ref = node.$ref.slice(prefix.length);
        }
        delete node.$id;
        delete node.$anchor;
      },
      'https://nds-api.invalid/'
    );
  }
  await transform(view, '');
  if (isRecord(view['x-nds-api-resources']))
    for (const [key, document] of Object.entries(view['x-nds-api-resources']))
      await transform(document, `/x-nds-api-resources/${escapePointer(key)}`);
  return view;
}
