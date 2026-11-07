import { mutateModel } from './direction-v3.mjs';
import { swaggerFixture } from './e17-swagger-v3.mjs';
const model = (flag, enabled) => ({
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string', ...(enabled ? { [flag]: true } : {}) } }
});
export function e17ReadWriteCases() {
  const cases = [];
  for (const version of ['3.0.3', '3.1.0'])
    for (const flag of ['readOnly', 'writeOnly'])
      for (const name of ['Input', 'Output'])
        for (const reverse of [false, true]) {
          const [before, after] = mutateModel(name, model(flag, !reverse), model(flag, reverse), version);
          const breaking =
            version !== '3.1.0' &&
            ((name === 'Input' && flag === 'readOnly' && !reverse) ||
              (name === 'Output' && flag === 'writeOnly' && reverse));
          cases.push({
            id: `F37/${flag}/${name}/${reverse}`,
            version,
            before,
            after,
            breaking,
            partial: version === '3.1.0'
          });
        }
  for (const flag of ['readOnly', 'writeOnly'])
    for (const name of ['Input', 'Output'])
      for (const reverse of [false, true]) {
        const pair = mutateModel(name, model(flag, true), model(flag, true), '3.0.3');
        pair[1].openapi = '3.1.0';
        if (reverse) pair.reverse();
        cases.push({
          id: `F37/dialect-switch/${flag}/${name}/${reverse}`,
          version: reverse ? '3.1.0->3.0.3' : '3.0.3->3.1.0',
          before: pair[0],
          after: pair[1],
          partial: true,
          rule: 'SCHEMA_SEMANTICS_REVIEW',
          severity: 'REVIEW',
          direction: name === 'Input' ? 'request' : 'response'
        });
      }
  for (const reverse of [false, true]) {
    const [before, after] = mutateModel('Input', model('readOnly', !reverse), model('readOnly', reverse), '3.0.3').map(
      swaggerFixture
    );
    cases.push({
      id: `F37/readOnly/Input/${reverse}`,
      version: '2.0',
      before,
      after,
      breaking: !reverse,
      partial: false
    });
  }
  return cases;
}
