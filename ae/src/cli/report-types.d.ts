export interface Location {
  documentId: string;
  pointer: string;
}
export interface Snapshot {
  canonical: Record<string, unknown>;
  specSha256: string;
  namesSha256?: string | null;
  generationInputsSha256?: string | null;
  locations?: Record<string, Location>;
}
export interface Finding {
  id: string;
  ruleId: string;
  severity: 'BREAKING' | 'REVIEW' | 'INFO';
  scope: 'api' | 'client' | 'metadata';
  direction: 'request' | 'response' | 'security' | 'none';
  compatibility: 'breaking' | 'compatible' | 'unknown' | 'not-applicable';
  operationKeys: string[];
  generatedSymbols: string[];
  locations: { before: Location | null; after: Location | null };
  reasonCode: string;
  message: string;
  impact: string;
  actions: { code: string; message: string }[];
  evidence?: unknown;
}
export interface ServerDiagnostic {
  code:
    | 'SERVER_ALTERNATIVES'
    | 'SERVER_OVERRIDE'
    | 'SERVER_TARGET_VARIATION'
    | 'SERVER_MOUNT_VARIATION'
    | 'SERVER_PREFIX_REVIEW'
    | 'SERVER_ANALYSIS_PARTIAL'
    | 'SERVER_DECLARATION_INVALID';
  level: 'info' | 'warning' | 'error';
  sourceId: string;
  originTag: string;
  operationKeys: string[];
  evidence: (Location & { scope: 'document' | 'path' | 'operation'; serverDisplay: string })[];
  analysis: 'complete' | 'partial';
  message: string;
  suggestedActions: string[];
}
export interface ReportInput {
  specSha256: string;
  namesSha256: string | null;
  generationInputsSha256: string | null;
}
export interface CodePreview {
  classification: 'CODE_REVIEW' | 'FORMAT_ONLY' | 'METADATA_ONLY' | null;
  beforeProfileSha256: string | null;
  afterProfileSha256: string;
  files: {
    path: string;
    kind: 'added' | 'removed' | 'modified';
    beforeSha256: string | null;
    afterSha256: string | null;
  }[];
}
export interface ChangeReport {
  reportVersion: 1;
  kind: 'candidate-diff' | 'adoption' | 'baseline-generation';
  sourceId: string;
  inputs: { baseline: ReportInput | null; subject: ReportInput };
  profile: {
    normalizerVersion: string;
    ruleSetVersion: string;
    engine: { name: string; version: string; artifactSha256: string } | null;
    generator: { orvalVersion: string; aeTemplateVersion: string } | null;
    clientTypes?: { version: number; typescriptVersion: string; optionsSha256: string; dependencySha256: string };
    analysisProfileSha256: string;
  };
  analysis: {
    status: 'complete' | 'partial' | 'failed';
    api: 'complete' | 'partial' | 'failed' | 'not-applicable';
    client: 'complete' | 'partial' | 'failed' | 'not-requested';
    servers: 'complete' | 'partial' | 'failed';
    issues: {
      scope: 'api' | 'client' | 'servers' | 'report';
      code: string;
      level: 'info' | 'warning' | 'error';
      message: string;
    }[];
  };
  summary: {
    counts: Record<'BREAKING' | 'REVIEW' | 'INFO', number>;
    affectedOperationCount: number;
    highestSeverity: 'BREAKING' | 'REVIEW' | 'INFO' | null;
    conclusion: 'not-compared' | 'breaking' | 'review' | 'no-breaking-detected';
  };
  findings: Finding[];
  serverDiagnostics: ServerDiagnostic[];
  codePreview: CodePreview | null;
  [key: string]: unknown;
}
