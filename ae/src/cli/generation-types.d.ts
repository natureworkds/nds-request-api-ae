export interface GeneratedSourceFacts {
  source: { id: string; output: string; origin: string };
  sourceKey: string;
  names: Record<string, import('./api-names.js').OperationName>;
  exports: Record<string, { flat: string; builder: string }>;
}
