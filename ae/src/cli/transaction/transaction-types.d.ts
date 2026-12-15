export type Operation = 'pull' | 'apply' | 'discard' | 'generate';
export type Role = 'output' | 'baseline' | 'state' | 'report';
export interface Write {
  path: string;
  role: Role;
  expectedSha256: string | null;
  content: Uint8Array | string | null;
}
export interface Cleanup {
  path: string;
  expectedSha256: string;
}
export interface Plan {
  operation: Operation;
  sourceIds: readonly string[];
  outputRoots: readonly string[];
  writes: readonly Write[];
  readOnly?: Readonly<Record<string, string | null>>;
  cleanup?: readonly Cleanup[];
}
export interface Entry {
  path: string;
  role: Role;
  oldSha256: string | null;
  newSha256: string | null;
  oldFile: string | null;
  newFile: string | null;
}
export interface Journal {
  batchVersion: 1;
  operation: Operation;
  transactionId: string;
  sourceIds: string[];
  outputRoots: string[];
  phase: 'PREPARED' | 'INSTALLING' | 'BASELINE_COMMITTING' | 'COMMITTED' | 'CLEANUP';
  files: Entry[];
  readOnly: Record<string, string | null>;
  cleanup: Cleanup[];
  installed: string[];
}
export type ProjectLock = Awaited<ReturnType<typeof import('./project-lock.js').acquireProjectLock>>;
export type Fault = (point: string, journal: Readonly<Journal>) => void | Promise<void>;
