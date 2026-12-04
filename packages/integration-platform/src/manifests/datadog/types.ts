/**
 * Datadog Credential Types
 */

export interface DatadogCredentials {
  region: string;
  apiKey: string;
  applicationKey: string;
}

export const DATADOG_REGIONS: Record<string, string> = {
  us1: 'https://api.datadoghq.com',
  us3: 'https://api.us3.datadoghq.com',
  us5: 'https://api.us5.datadoghq.com',
  eu1: 'https://api.datadoghq.eu',
  ap1: 'https://api.ap1.datadoghq.com',
};
