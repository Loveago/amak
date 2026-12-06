export type ProviderType = "MANUAL" | "ELITNUT" | (string & {});

export interface ElitnutConfig {
  enabled: boolean;
  apiKey: string;
}

export interface ProviderRoutingConfig {
  enabled: boolean; // Master switch: if false, everything is manual export
  defaultProvider: ProviderType;
  autoDispatch: boolean; // Dispatch immediately on order creation
  networkRoutes: Record<string, ProviderType>; // e.g. { "MTN": "ELITNUT", "TELECEL": "ELITNUT", "AIRTELTIGO_ISHARE": "MANUAL", ... }
  elitnut: ElitnutConfig;
  customProviders?: Record<string, unknown>;
  [key: string]: any;
}

export interface ProviderDispatchResult {
  success: boolean;
  provider: ProviderType;
  providerReference?: string;
  status?: string;
  price?: number | string;
  error?: string;
  raw?: unknown;
}

export interface NumberVerificationResult {
  validNumbers: string[];
  invalidNumbers: string[];
  raw?: unknown;
}
