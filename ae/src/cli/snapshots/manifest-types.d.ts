export interface FormatterProfile {
  provider: 'host' | 'ae';
  name: 'oxfmt' | 'prettier';
  version: string;
  configSha256: string;
  dependenciesSha256: string;
}
export interface GenerationProfile {
  toolVersion: string;
  orvalVersion: string;
  templateVersion: string;
  normalizerVersion: string;
  formatter: FormatterProfile;
}
export interface SourceInputs {
  output: string;
  origin: string;
  specSha256: string;
  configSha256: string;
  namesVersion: 1;
  namesSha256: string;
}
export interface GeneratedFile {
  kind: 'orval-client' | 'model' | 'mutator' | 'source-entry' | 'factory' | 'binding' | 'root-entry' | 'lazy-entry';
  sourceIds: string[];
  profileId: string;
  sha256: string;
}
export interface Manifest {
  manifestVersion: 1;
  manifestProfileId: string;
  profiles: Record<string, GenerationProfile>;
  sources: Record<string, SourceInputs>;
  files: Record<string, GeneratedFile>;
}
