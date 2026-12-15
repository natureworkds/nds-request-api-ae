export type HostDiagnosticCode =
  | 'HOST_CALL_INCOMPATIBLE'
  | 'HOST_TYPES_EXISTING'
  | 'HOST_TYPES_UNATTRIBUTED'
  | 'HOST_TYPECHECK_UNAVAILABLE';
export interface HostIssue {
  scope: 'client';
  code: HostDiagnosticCode;
  level: 'warning';
  message: string;
  documentId?: string;
  pointer?: string;
  tsCode?: number;
}
export interface HostImpact {
  scope: 'project';
  status: 'complete' | 'partial' | 'unavailable';
  engine: 'typescript';
  version?: string;
  config?: string;
  inputSha256?: string;
  fileCount?: number;
  counts: { existing: number; incompatible: number; unattributed: number };
  shown: number;
  issues: HostIssue[];
}
export interface HostWorkerInput {
  root: string;
  mirror: string;
  config: string;
  before: Record<string, string>;
  after: Record<string, string>;
}
