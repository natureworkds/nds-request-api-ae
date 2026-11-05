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
