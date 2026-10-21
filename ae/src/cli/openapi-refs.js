// @ts-nocheck
import { createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'yaml';

function fail(message) {
  throw new Error(message);
}

function parseSpec(content, sourceName) {
  try {
    return parse(content.toString('utf8'));
  } catch (error) {
    fail(`Cannot parse OpenAPI document ${sourceName}: ${error.message}`);
  }
}

function pointerTarget(document, fragment, originalRef) {
  if (!fragment) return document;
  if (!fragment.startsWith('/')) fail(`Unsupported external reference fragment: ${originalRef}`);
  let pointer;
  try {
    pointer = decodeURIComponent(fragment);
  } catch {
    fail(`Invalid URI encoding in external reference: ${originalRef}`);
  }
  const target = pointer
    .slice(1)
    .split('/')
    .map(part => part.replace(/~1/g, '/').replace(/~0/g, '~'));
  let value = document;
  for (const part of target) value = value?.[part];
  if (value === undefined) fail(`Unresolved external OpenAPI reference: ${originalRef}`);
  return value;
}

export async function resolveExternalRefs(spec, source, root, headers, timeoutMs) {
  const isRemoteRoot = source.kind === 'url';
  const sourceUri = isRemoteRoot
    ? new URL(source.location).href
    : pathToFileURL(await realpath(path.resolve(root, source.location))).href;
  const rootDirectory = isRemoteRoot ? undefined : path.dirname(fileURLToPath(sourceUri));
  const rootOrigin = isRemoteRoot ? new URL(sourceUri).origin : undefined;
  const allowedRefOrigins = new Set([rootOrigin, ...(source.externalOrigins ?? [])].filter(Boolean));
  const rootDocument = { uri: sourceUri, spec };
  const documents = new Map([[sourceUri, rootDocument]]);
  const externalDocuments = {};
  const dependencyHashes = new Map();
  const queue = [rootDocument];
  const seenOwners = new WeakSet();
  let externalBytes = 0;
  const configuredLimit = Number(source.maxExternalDocuments ?? 64);
  const maxDocuments = Number.isFinite(configuredLimit) ? Math.min(Math.max(configuredLimit, 1), 256) : 64;
  while (queue.length) {
    const documentEntry = queue.shift();
    const pending = [documentEntry.spec];
    while (pending.length) {
      const owner = pending.pop();
      if (!owner || typeof owner !== 'object' || seenOwners.has(owner)) continue;
      seenOwners.add(owner);
      if (typeof owner.$ref === 'string' && owner.$ref.startsWith('#/') && documentEntry !== rootDocument) {
        const key = createHash('sha256').update(documentEntry.uri).digest('hex').slice(0, 20);
        owner.$ref = `#/x-nds-api-external/${key}${owner.$ref}`;
      }
      if (typeof owner.$ref === 'string' && !owner.$ref.startsWith('#')) {
        const originalRef = owner.$ref;
        const targetUrl = new URL(originalRef, documentEntry.uri);
        const fragment = targetUrl.hash.slice(1);
        targetUrl.hash = '';
        let canonicalUri;
        if (targetUrl.protocol === 'file:') {
          if (!rootDirectory) fail(`Remote OpenAPI sources cannot reference local files: ${originalRef}`);
          const requestedPath = path.resolve(path.dirname(fileURLToPath(documentEntry.uri)), fileURLToPath(targetUrl));
          if (requestedPath !== rootDirectory && !requestedPath.startsWith(`${rootDirectory}${path.sep}`))
            fail(`External file reference escapes the OpenAPI source directory: ${originalRef}`);
          const resolvedPath = await realpath(requestedPath);
          if (resolvedPath !== rootDirectory && !resolvedPath.startsWith(`${rootDirectory}${path.sep}`))
            fail(`External file reference escapes the OpenAPI source directory: ${originalRef}`);
          canonicalUri = pathToFileURL(resolvedPath).href;
        } else if (targetUrl.protocol === 'http:' || targetUrl.protocol === 'https:') {
          if (!allowedRefOrigins.has(targetUrl.origin))
            fail(
              `Remote external references must use the source origin or source.externalOrigins allowlist: ${originalRef}`
            );
          canonicalUri = targetUrl.href;
        } else fail(`Unsupported external reference scheme: ${originalRef}`);

        let targetDocument = documents.get(canonicalUri);
        if (!targetDocument) {
          if (documents.size >= maxDocuments) fail(`OpenAPI external reference limit exceeded (${maxDocuments}).`);
          let content;
          if (canonicalUri.startsWith('file:')) content = await readFile(fileURLToPath(canonicalUri));
          else {
            const origin = new URL(canonicalUri).origin;
            const response = await fetch(canonicalUri, {
              headers: origin === rootOrigin ? headers : {},
              signal: AbortSignal.timeout(timeoutMs)
            });
            if (!response.ok) fail(`External OpenAPI reference returned HTTP ${response.status}: ${originalRef}`);
            if (new URL(response.url).origin !== origin)
              fail(`External OpenAPI reference redirected to a different origin: ${originalRef}`);
            content = Buffer.from(await response.arrayBuffer());
          }
          if (content.byteLength > 10 * 1024 * 1024) fail(`External OpenAPI reference exceeds 10 MiB: ${originalRef}`);
          externalBytes += content.byteLength;
          if (externalBytes > 25 * 1024 * 1024) fail('OpenAPI external references exceed the 25 MiB total limit.');
          targetDocument = { uri: canonicalUri, spec: parseSpec(content, canonicalUri) };
          documents.set(canonicalUri, targetDocument);
          queue.push(targetDocument);
          dependencyHashes.set(canonicalUri, createHash('sha256').update(content).digest('hex'));
          const key = createHash('sha256').update(canonicalUri).digest('hex').slice(0, 20);
          externalDocuments[key] = targetDocument.spec;
        }
        pointerTarget(targetDocument.spec, fragment, originalRef);
        let normalizedFragment;
        try {
          normalizedFragment = decodeURIComponent(fragment);
        } catch {
          fail(`Invalid URI encoding in external reference: ${originalRef}`);
        }
        const externalKey =
          canonicalUri === sourceUri ? undefined : createHash('sha256').update(canonicalUri).digest('hex').slice(0, 20);
        owner.$ref = externalKey
          ? `#/x-nds-api-external/${externalKey}${normalizedFragment}`
          : `#${normalizedFragment}`;
      }
      for (const child of Object.values(owner)) if (child && typeof child === 'object') pending.push(child);
    }
  }
  if (Object.keys(externalDocuments).length) spec['x-nds-api-external'] = externalDocuments;
  return [...dependencyHashes].sort(([left], [right]) => left.localeCompare(right)).map(([, hash]) => hash);
}
