export interface ClientTypeSource {
  id: string;
  before: { output: string; origin: string } | null;
  after: { output: string; origin: string };
}
export interface ClientTypeInput {
  root: string;
  before: Record<string, string>;
  after: Record<string, string>;
  sources: ClientTypeSource[];
}
export interface ClientTypeFact {
  sourceId: string;
  operationKeys: string[];
  generatedSymbols: string[];
  facet:
    | 'parameters'
    | 'default-data'
    | 'full-response'
    | 'raw-body'
    | 'error-model'
    | 'signature'
    | 'public-type'
    | 'binding';
  ruleId: string;
  severity: 'BREAKING' | 'REVIEW' | 'INFO';
  compatibility: 'breaking' | 'unknown' | 'compatible' | 'not-applicable';
  reasonCode: string;
  probeMemberPath?: string[];
  consumerEvidence?: { baselineAccepted: true; candidateTsCodes: number[]; memberPaths: string[][] };
  before: { file: string; line: number; column: number } | null;
  after: { file: string; line: number; column: number } | null;
  evidence: {
    beforeSha256: string | null;
    afterSha256: string | null;
    oldToNew: boolean | null;
    newToOld: boolean | null;
    requiredPaths?: string[][];
  };
}
export interface ClientTypeResult {
  version: 1;
  status: 'complete' | 'partial';
  basis: 'actual-formal-to-proposed/current-dependencies';
  typescriptVersion: string;
  optionsSha256: string;
  dependencySha256: string;
  inputSha256: string;
  sourceStatus: Record<string, 'complete' | 'partial' | 'not-compared'>;
  counts: { operations: number; models: number };
  facts: ClientTypeFact[];
  issues: { code: string; sourceId?: string; message: string }[];
}
