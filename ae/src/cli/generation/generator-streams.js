import { fail, isRecord, escapePointer } from '../foundation/diagnostics.js';
import { resolvedObject } from '../model/api-model.js';

/** Recognize the stream-only ABI. Mixed HTTP/SSE negotiation needs an explicit adapter,
 * never a callable HTTP function that buffers an infinite response.
 * @param {Record<string,unknown>} spec
 * @param {ReturnType<import('../model/api-model.js').operations>[number]} item
 * @param {import('../sources/source-config.js').SourceConfig} source
 */
export function streamOperation(spec, item, source) {
  const responses = resolvedObject(spec, item.operation.responses, source.id);
  const entries = Object.entries(responses).map(([status, value]) => {
    const response = resolvedObject(spec, value, source.id);
    const media = isRecord(response.content) ? Object.keys(response.content) : [];
    return {
      status,
      media,
      stream: media.some(key => key.split(';')[0]?.trim().toLowerCase() === 'text/event-stream')
    };
  });
  if (!entries.some(entry => entry.stream)) return false;
  const invalid =
    entries.find(entry => entry.stream && (entry.status !== '200' || entry.media.length !== 1)) ??
    entries.find(entry => /^(?:2\d\d|2XX)$/iu.test(entry.status) && !['200', '204'].includes(entry.status));
  if (invalid || !entries.some(entry => entry.status === '200' && entry.stream) || item.method === 'HEAD')
    fail(
      'GENERATION_STREAM_RESPONSE_UNSUPPORTED',
      'SSE 首期要求独立 HTTP 200 text/event-stream，可另有204及非流错误响应；混合成功媒体/范围状态/HEAD不能降级为普通HTTP。',
      {
        sourceId: source.id,
        stage: 'generation',
        pointer: `/paths/${escapePointer(item.route)}/${item.method.toLowerCase()}/responses/${escapePointer(invalid?.status ?? '200')}`,
        suggestion: '为推送提供独立200 event-stream响应；混合协议需先补经验证的协商适配。'
      }
    );
  if (source.operationPolicy[item.identity]?.responseType !== undefined)
    fail(
      'GENERATION_STREAM_POLICY_UNSUPPORTED',
      'SSE消息不进入普通HTTP responseType/业务解包链，不能静默忽略此覆盖。',
      {
        sourceId: source.id,
        stage: 'generation',
        pointer: `/paths/${escapePointer(item.route)}/${item.method.toLowerCase()}`
      }
    );
  return true;
}
