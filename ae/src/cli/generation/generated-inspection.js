import ts from 'typescript';
import { fail, isRecord } from '../foundation/diagnostics.js';
import { stableJSON } from '../sources/source-normalize.js';
import { namespace, isGeneratedIdentifier } from '../model/api-names.js';
/** @param {string} file @param {string} text */
const parse = (file, text) => ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
/** @returns {never} */
const invalid = () =>
  fail(
    'GENERATED_STRUCTURE_UNKNOWN',
    '当前生成源码不匹配已识别的静态模板结构；不会执行宿主模块或用命名锁猜实际导出。',
    { stage: 'inspection' }
  );
/** @param {ts.Node|undefined} node @returns {unknown} */
function literal(node) {
  if (!node) return invalid();
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (node.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(literal);
  if (ts.isObjectLiteralExpression(node))
    return Object.fromEntries(
      node.properties.map(property => {
        if (
          !ts.isPropertyAssignment(property) ||
          (!ts.isIdentifier(property.name) && !ts.isStringLiteral(property.name))
        )
          return invalid();
        return [property.name.text, literal(property.initializer)];
      })
    );
  return invalid();
}
/** @param {ts.SourceFile} source */
function variables(source) {
  const result = new Map();
  for (const statement of source.statements)
    if (ts.isVariableStatement(statement))
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) {
          if (result.has(declaration.name.text)) invalid();
          result.set(declaration.name.text, declaration.initializer);
        }
      }
  return /** @type {Map<string,ts.Expression|undefined>} */ (result);
}
/** @param {ts.Expression|undefined} expression */
function frozen(expression) {
  if (
    !expression ||
    !ts.isCallExpression(expression) ||
    !ts.isIdentifier(expression.expression) ||
    expression.expression.text !== 'frozenRecord' ||
    expression.arguments.length !== 1
  )
    return invalid();
  const argument = expression.arguments[0];
  if (!argument || !ts.isObjectLiteralExpression(argument)) return invalid();
  return argument;
}
/** @param {ts.ObjectLiteralElementLike} property */
function propertyName(property) {
  if (!ts.isPropertyAssignment(property) || (!ts.isStringLiteral(property.name) && !ts.isIdentifier(property.name)))
    return invalid();
  return property.name.text;
}

/** Read facts G from actual TypeScript syntax; never execute modules and never substitute N.
 * Hash ownership must be verified by the caller before inspecting installed files.
 * @param {string} clientText @param {string} barrelText @param {{id:string,origin:string}} source
 */
export function inspectGeneratedSource(clientText, barrelText, source) {
  const client = parse(source.id + '.ts', clientText),
    barrel = parse('index.ts', barrelText);
  const clientVariables = variables(client),
    barrelVariables = variables(barrel);
  /** @type {Map<string,{identity:string,meta:Record<string,unknown>}>} */
  const builders = new Map();
  /** @type {Map<string,string>} */
  const flat = new Map();
  for (const [name, expression] of clientVariables) {
    if (
      expression &&
      ts.isArrowFunction(expression) &&
      ts.isCallExpression(expression.body) &&
      ts.isIdentifier(expression.body.expression) &&
      ['bindOperation', 'bindStreamOperation'].includes(expression.body.expression.text)
    ) {
      const descriptor = literal(expression.body.arguments[0]);
      if (
        !isRecord(descriptor) ||
        !isRecord(descriptor.meta) ||
        descriptor.origin !== source.origin ||
        descriptor.meta.sourceId !== source.id ||
        descriptor.method !== descriptor.meta.method ||
        descriptor.path !== descriptor.meta.path ||
        typeof descriptor.method !== 'string' ||
        typeof descriptor.path !== 'string'
      )
        invalid();
      builders.set(name, { identity: `${descriptor.method} ${descriptor.path}`, meta: descriptor.meta });
    } else if (
      expression &&
      ts.isCallExpression(expression) &&
      ts.isIdentifier(expression.expression) &&
      expression.arguments.length === 0
    )
      flat.set(name, expression.expression.text);
  }
  /** @type {Record<string,import('../model/api-names.js').OperationName>} */
  const names = Object.create(null);
  /** @type {Record<string,{flat:string,builder:string}>} */
  const exports = Object.create(null);
  const root = frozen(barrelVariables.get('generatedSource'));
  for (const property of root.properties) {
    const group = propertyName(property);
    if (group === '$meta') continue;
    if (!isGeneratedIdentifier(group) || !ts.isPropertyAssignment(property)) invalid();
    for (const operation of frozen(property.initializer).properties) {
      const name = propertyName(operation);
      if (
        !isGeneratedIdentifier(name) ||
        !ts.isPropertyAssignment(operation) ||
        !ts.isPropertyAccessExpression(operation.initializer) ||
        !ts.isIdentifier(operation.initializer.expression) ||
        operation.initializer.expression.text !== 'operations'
      )
        invalid();
      const flatName = operation.initializer.name.text;
      const builderName = flat.get(flatName),
        item = builderName ? builders.get(builderName) : undefined;
      if (
        !item ||
        !builderName ||
        item.meta.group !== group ||
        item.meta.operation !== name ||
        Object.hasOwn(names, item.identity)
      )
        invalid();
      names[item.identity] = { group, operation: name };
      exports[item.identity] = { flat: flatName, builder: builderName };
    }
  }
  if (Object.keys(names).length !== builders.size || flat.size !== builders.size) invalid();
  const sourceKey = namespace(source.id);
  const sourceExport = barrel.statements.some(
    statement =>
      ts.isExportDeclaration(statement) &&
      statement.exportClause &&
      ts.isNamedExports(statement.exportClause) &&
      statement.exportClause.elements.some(
        element => element.name.text === sourceKey && element.propertyName?.text === 'generatedSource'
      )
  );
  if (!sourceExport) invalid();
  const factory = barrel.statements.find(
    statement => ts.isFunctionDeclaration(statement) && statement.name?.text === 'createSourceApi'
  );
  if (!factory || !ts.isFunctionDeclaration(factory) || !factory.body) invalid();
  const returned = factory.body.statements.filter(ts.isReturnStatement);
  if (returned.length !== 1) invalid();
  const factoryRoot = frozen(returned[0]?.expression);
  /** @type {Record<string,Record<string,string>>} */
  const actualFactory = Object.create(null),
    expectedFactory = Object.create(null);
  for (const property of factoryRoot.properties) {
    const group = propertyName(property);
    if (group === '$meta') continue;
    if (!ts.isPropertyAssignment(property)) invalid();
    const operations = Object.create(null);
    for (const operation of frozen(property.initializer).properties) {
      const name = propertyName(operation);
      const argument =
        ts.isPropertyAssignment(operation) && ts.isCallExpression(operation.initializer)
          ? operation.initializer.arguments[0]
          : undefined;
      if (
        !ts.isPropertyAssignment(operation) ||
        !ts.isCallExpression(operation.initializer) ||
        !ts.isPropertyAccessExpression(operation.initializer.expression) ||
        !ts.isIdentifier(operation.initializer.expression.expression) ||
        operation.initializer.expression.expression.text !== 'operations' ||
        operation.initializer.arguments.length !== 1 ||
        !argument ||
        !ts.isIdentifier(argument) ||
        argument.text !== 'instance'
      )
        invalid();
      operations[name] = operation.initializer.expression.name.text;
    }
    actualFactory[group] = operations;
  }
  for (const [identity, name] of Object.entries(names))
    (expectedFactory[name.group] ??= Object.create(null))[name.operation] = exports[identity]?.builder ?? invalid();
  if (stableJSON(actualFactory) !== stableJSON(expectedFactory)) invalid();
  return { names, exports, sourceKey };
}
