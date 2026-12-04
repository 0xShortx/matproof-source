import { tool } from 'ai';
import { z } from 'zod';

export const promptForSecretTool = () =>
  tool({
    description:
      'Ask the user to provide a secret (API key, token, credential) required ' +
      'for the automation to run. The UI will render a secure form for the user ' +
      'to submit the value — it is stored encrypted. Call this BEFORE generating ' +
      'a script that depends on the secret. Name must be UPPER_SNAKE_CASE.',
    inputSchema: z.object({
      name: z
        .string()
        .regex(/^[A-Z][A-Z0-9_]*$/, 'Name must be UPPER_SNAKE_CASE')
        .max(100),
      description: z.string().max(500).optional(),
      category: z.string().max(100).optional(),
    }),
    execute: async ({ name, description, category }) => ({
      success: true,
      prompted: true,
      secretName: name,
      description,
      category,
    }),
  });
