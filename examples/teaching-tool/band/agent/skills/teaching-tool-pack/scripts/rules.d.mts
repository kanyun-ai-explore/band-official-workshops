// rules.mjs 的类型（packages/acceptance 的一致性单测用）。
export declare const ACTION_LIMIT_MS: number;
export declare const PROTOCOL_ERRORS: string[];
export declare const CONFIG_SCHEMA_KEYWORDS: string[];
export declare function validateManifestRules(m: unknown): string[];
export declare function validateActionsRules(a: unknown): string[];
export declare function configSchemaIssues(schema: unknown, at?: string): string[];
export declare function parseRgb(value: string): [number, number, number, number] | null;
export declare function contrastRatio(a: number[], b: number[]): number;
export declare function textContrast(t: { fg: string; bgs: string[]; opacity: number }):
  | number
  | null;
export declare function contrastFloor(t: { size: number; bold: boolean }): number;
