import ts from 'typescript';
import path from 'node:path';
import { fail } from '../foundation/diagnostics.js';
import { sharedFileKinds, sourceFileKinds } from '../model/generated-layout.js';

/** @param {string} stageRoot @param {readonly import('./generation-types.js').GeneratedSourceFacts[]} generated */
export function verifyGeneratedTree(stageRoot, generated) {
  const relativeFiles = [
    ...Object.keys(sharedFileKinds),
    ...generated.flatMap(item => Object.keys(sourceFileKinds(item.source)))
  ];
  const rootNames = relativeFiles.map(file => path.resolve(stageRoot, file));
  const program = ts.createProgram({
    rootNames,
    options: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      strict: true,
      noEmit: true,
      skipLibCheck: false,
      types: [],
      lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts']
    }
  });
  const issues = ts.getPreEmitDiagnostics(program).filter(item => item.category === ts.DiagnosticCategory.Error);
  if (issues.length) {
    const diagnostic = issues[0];
    const file = diagnostic?.file;
    const relative = file ? path.relative(stageRoot, file.fileName).replaceAll('\\', '/') : 'generated';
    const position =
      file && diagnostic?.start !== undefined ? file.getLineAndCharacterOfPosition(diagnostic.start) : undefined;
    const label = relative.startsWith('../') ? `runtime-types/${path.basename(relative)}` : relative;
    const message = ts
      .flattenDiagnosticMessageText(diagnostic?.messageText ?? 'Type check unavailable', ' ')
      .replace(/(['"])(?:[A-Za-z]:[/\\]|\/)[^'"\r\n]+\1/gu, "'<resolved-file>'")
      .slice(0, 600);
    fail('GENERATION_TYPE_INVALID', `生成物自身类型检查失败：TS${diagnostic?.code ?? 0} ${message}`, {
      stage: 'integrity',
      documentId: label,
      pointer: position ? `line:${position.line + 1}:column:${position.character + 1}` : '',
      suggestion: '查看此处生成源码和真实 SDK 类型依赖。此项是生成物硬失败，不能作为宿主调用问题跳过。'
    });
  }
  const checker = program.getTypeChecker();
  for (const item of generated) {
    const source = program.getSourceFile(path.resolve(stageRoot, item.source.output, item.source.id + '.ts'));
    const module = source ? checker.getSymbolAtLocation(source) : undefined;
    if (!source || !module)
      fail('GENERATION_EXPORT_INVALID', 'Orval 模块不存在或不是可验证模块。', {
        sourceId: item.source.id,
        stage: 'integrity'
      });
    const exports = new Map(checker.getExportsOfModule(module).map(symbol => [symbol.getName(), symbol]));
    for (const [identity, names] of Object.entries(item.exports))
      for (const name of [names.flat, names.builder]) {
        const symbol = exports.get(name);
        const declaration = symbol?.valueDeclaration;
        const type = symbol && declaration ? checker.getTypeOfSymbolAtLocation(symbol, declaration) : undefined;
        const stream = type?.getProperty('stream');
        const streamType = stream && declaration ? checker.getTypeOfSymbolAtLocation(stream, declaration) : undefined;
        const validStream =
          name === names.flat &&
          type?.getSymbol()?.getName() === 'GeneratedStreamOperation' &&
          !type.getCallSignatures().length &&
          streamType?.getCallSignatures().length === 1;
        if (!symbol || !declaration || (!type?.getCallSignatures().length && !validStream))
          fail('GENERATION_EXPORT_INVALID', `实际导出不是已识别的HTTP函数或SSE门面：${identity}。`, {
            sourceId: item.source.id,
            stage: 'integrity'
          });
      }
  }
  return { status: 'complete', files: relativeFiles, typescriptVersion: ts.version };
}
