import type { Json } from '@exodus/schemasafe';
export type Schema = Record<string, Json>;
export interface Parameter {
  schema: Schema;
  required?: boolean;
  description?: string;
}
export interface Content {
  kind: 'json' | 'text' | 'binary' | 'empty';
  schema?: Schema;
  mediaType?: string;
  required?: boolean;
  description?: string;
  headers?: Record<string, Parameter>;
}
export interface CustomOperation {
  operationId?: string;
  tags?: string[];
  summary?: string;
  description?: string;
  deprecated?: boolean;
  pathParams?: Record<string, Schema>;
  query?: Record<string, Parameter>;
  headers?: Record<string, Parameter>;
  body?: Content;
  responses: Record<string, Content>;
  security?: Record<string, string[]>[];
}
export interface CustomDefinition {
  ndsApi: 1;
  schemas?: Record<string, Schema>;
  securitySchemes?: Record<string, Schema>;
  security?: Record<string, string[]>[];
  operations: Record<string, CustomOperation>;
}
