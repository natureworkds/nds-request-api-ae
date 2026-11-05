import { readFileSync } from 'node:fs';
import { validator } from '@exodus/schemasafe';
import { fail, object, isRecord } from './diagnostics.js';
const validate = validator(JSON.parse(readFileSync(new URL('./response.schema.json', import.meta.url), 'utf8')), {
  includeErrors: true,
  allErrors: false
});

/** @param {unknown} value @param {string} pointer */
export function validateResponseConfig(value, pointer) {
  if (!validate(/** @type {import('@exodus/schemasafe').Json} */ (value)))
    fail('CONFIG_RESPONSE_INVALID', 'response 不满足固定的解包配置 schema。', { pointer });
  const response = object(value, pointer);
  const rules = response.unwrap;
  if (Array.isArray(rules))
    rules.forEach((rule, index) => {
      if (!isRecord(rule) || !isRecord(rule.when)) return;
      if (rule.when.always === true && index !== rules.length - 1)
        fail('CONFIG_RESPONSE_INVALID', 'always 规则只能放在最后。', { pointer: `${pointer}/unwrap/${index}` });
    });
  return response;
}
