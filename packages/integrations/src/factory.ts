import type { AWSCredentials } from './aws/src';
import { fetch as awsFetch } from './aws/src';

import type { AzureCredentials } from './azure/src';
import { fetch as azureFetch } from './azure/src';

import type { GCPCredentials } from './gcp/src';
import { fetch as gcpFetch } from './gcp/src';

import type { OpenAICredentials } from './openai/src';
import { fetch as openaiFetch } from './openai/src';

import type { AnthropicCredentials } from './anthropic/src';
import { fetch as anthropicFetch } from './anthropic/src';

import type { HuggingFaceCredentials } from './huggingface/src';
import { fetch as hfFetch } from './huggingface/src';

import type { WandbCredentials } from './wandb/src';
import { fetch as wandbFetch } from './wandb/src';

import type { MistralCredentials } from './mistral/src';
import { fetch as mistralFetch } from './mistral/src';

// Add Deel credentials type
interface DeelCredentials {
  api_key: string;
}

// Add GitHub credentials type
interface GitHubCredentials {
  GITHUB_TOKEN: string;
}

// Define the EncryptedData type locally to avoid import issues
interface EncryptedData {
  encrypted: string;
  iv: string;
  tag: string;
  salt: string;
}

// Common interface for all integration findings
export interface IntegrationFinding {
  title: string;
  description: string;
  remediation: string;
  status: string;
  severity: string;
  resultDetails: any;
}

// Type for decrypt function
type DecryptFunction = (data: EncryptedData) => Promise<string>;

// Generic interface for integration handlers
export interface IntegrationHandler<T> {
  id: string;
  fetch: (credentials: T) => Promise<IntegrationFinding[]>;
  processCredentials: (
    encryptedSettings: Record<string, unknown>,
    decrypt: DecryptFunction,
  ) => Promise<T>;
}

// Common method to decrypt settings - takes decrypt function as a parameter
const decryptSettings = async (
  encryptedSettings: Record<string, unknown>,
  decrypt: DecryptFunction,
): Promise<Record<string, string | string[]>> => {
  const decryptedCredentials: Record<string, string | string[]> = {};

  for (const [key, value] of Object.entries(encryptedSettings)) {
    try {
      if (
        value &&
        typeof value === 'object' &&
        'encrypted' in value &&
        'iv' in value &&
        'tag' in value &&
        'salt' in value
      ) {
        decryptedCredentials[key] = await decrypt(value as EncryptedData);
        continue;
      }

      if (Array.isArray(value)) {
        const decryptedItems = await Promise.all(
          value.map(async (item) => {
            if (
              item &&
              typeof item === 'object' &&
              'encrypted' in item &&
              'iv' in item &&
              'tag' in item &&
              'salt' in item
            ) {
              return decrypt(item as EncryptedData);
            }
            return typeof item === 'string' ? item : '';
          }),
        );
        decryptedCredentials[key] = decryptedItems.filter((item) => item.length > 0);
        continue;
      }

      if (typeof value === 'string') {
        decryptedCredentials[key] = value;
        continue;
      }

      // If not encrypted, keep the original value
      decryptedCredentials[key] = String(value ?? '');
    } catch (error) {
      console.error(`Error decrypting field ${key}:`, error);
    }
  }

  return decryptedCredentials;
};

// Initialize handlers map
const handlers: Map<string, IntegrationHandler<any>> = new Map();

// Initialize AWS handler
handlers.set('aws', {
  id: 'aws',
  fetch: awsFetch,
  processCredentials: async (encryptedSettings, decrypt) => {
    const decrypted = await decryptSettings(encryptedSettings, decrypt);
    const region = typeof decrypted.region === 'string' ? decrypted.region : undefined;
    const regions = Array.isArray(decrypted.regions)
      ? decrypted.regions
      : region
        ? [region]
        : [];
    return {
      region,
      regions,
      access_key_id: String(decrypted.access_key_id || ''),
      secret_access_key: String(decrypted.secret_access_key || ''),
    } as AWSCredentials;
  },
});

// Initialize Azure handler
handlers.set('azure', {
  id: 'azure',
  fetch: azureFetch,
  processCredentials: async (encryptedSettings, decrypt) => {
    const decrypted = await decryptSettings(encryptedSettings, decrypt);
    return {
      AZURE_CLIENT_ID: decrypted.AZURE_CLIENT_ID,
      AZURE_TENANT_ID: decrypted.AZURE_TENANT_ID,
      AZURE_CLIENT_SECRET: decrypted.AZURE_CLIENT_SECRET,
      AZURE_SUBSCRIPTION_ID: decrypted.AZURE_SUBSCRIPTION_ID,
    } as AzureCredentials;
  },
});

// Initialize GCP handler
handlers.set('gcp', {
  id: 'gcp',
  fetch: gcpFetch,
  processCredentials: async (encryptedSettings, decrypt) => {
    const decrypted = await decryptSettings(encryptedSettings, decrypt);
    return {
      organization_id: decrypted.organization_id,
      service_account_key: decrypted.service_account_key,
    } as GCPCredentials;
  },
});

// Initialize Deel handler (mock implementation since we don't have the actual fetch function)
handlers.set('deel', {
  id: 'deel',
  // This is a placeholder implementation; replace with actual fetch once available
  fetch: async (credentials: DeelCredentials): Promise<IntegrationFinding[]> => {
    return []; // Return empty array as placeholder
  },
  processCredentials: async (encryptedSettings, decrypt) => {
    const decrypted = await decryptSettings(encryptedSettings, decrypt);
    return {
      api_key: decrypted.api_key,
    } as DeelCredentials;
  },
});

// Initialize GitHub handler
handlers.set('github', {
  id: 'github',
  // Placeholder for now - will be used by automations
  fetch: async (credentials: GitHubCredentials): Promise<IntegrationFinding[]> => {
    return []; // GitHub integration is primarily for automation access
  },
  processCredentials: async (encryptedSettings, decrypt) => {
    const decrypted = await decryptSettings(encryptedSettings, decrypt);
    return {
      GITHUB_TOKEN: decrypted.GITHUB_TOKEN,
    } as GitHubCredentials;
  },
});

// Initialize OpenAI handler (Phase 3 of EU AI Act plan)
handlers.set('openai', {
  id: 'openai',
  fetch: openaiFetch,
  processCredentials: async (encryptedSettings, decrypt) => {
    const decrypted = await decryptSettings(encryptedSettings, decrypt);
    const orgId = typeof decrypted.organization_id === 'string'
      ? decrypted.organization_id
      : undefined;
    return {
      api_key: String(decrypted.api_key || ''),
      organization_id: orgId && orgId.length > 0 ? orgId : undefined,
    } as OpenAICredentials;
  },
});

// Initialize Anthropic handler
handlers.set('anthropic', {
  id: 'anthropic',
  fetch: anthropicFetch,
  processCredentials: async (encryptedSettings, decrypt) => {
    const decrypted = await decryptSettings(encryptedSettings, decrypt);
    return {
      api_key: String(decrypted.api_key || ''),
    } as AnthropicCredentials;
  },
});

// Initialize HuggingFace handler
handlers.set('huggingface', {
  id: 'huggingface',
  fetch: hfFetch,
  processCredentials: async (encryptedSettings, decrypt) => {
    const decrypted = await decryptSettings(encryptedSettings, decrypt);
    return {
      api_token: String(decrypted.api_token || ''),
      organization: String(decrypted.organization || ''),
    } as HuggingFaceCredentials;
  },
});

// Initialize Weights & Biases handler
handlers.set('wandb', {
  id: 'wandb',
  fetch: wandbFetch,
  processCredentials: async (encryptedSettings, decrypt) => {
    const decrypted = await decryptSettings(encryptedSettings, decrypt);
    return {
      api_key: String(decrypted.api_key || ''),
      entity: String(decrypted.entity || ''),
    } as WandbCredentials;
  },
});

// Initialize Mistral AI handler (EU provider; same discovery path as OpenAI)
handlers.set('mistral', {
  id: 'mistral',
  fetch: mistralFetch,
  processCredentials: async (encryptedSettings, decrypt) => {
    const decrypted = await decryptSettings(encryptedSettings, decrypt);
    return {
      api_key: String(decrypted.api_key || ''),
    } as MistralCredentials;
  },
});

// Add additional integration handlers as needed

// Get an integration handler by ID
export const getIntegrationHandler = <T>(
  integrationId: string,
): IntegrationHandler<T> | undefined => {
  return handlers.get(integrationId);
};

// Export types
export type {
  AWSCredentials,
  AzureCredentials,
  DecryptFunction,
  EncryptedData,
  GCPCredentials,
  OpenAICredentials,
  AnthropicCredentials,
  HuggingFaceCredentials,
  WandbCredentials,
  MistralCredentials,
};
