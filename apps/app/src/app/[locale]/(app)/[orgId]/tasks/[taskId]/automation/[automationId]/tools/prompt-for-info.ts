import { tool } from 'ai';
import { z } from 'zod';

export function promptForInfoTool() {
  return tool({
    description:
      'Ask the user for non-secret information (parameter values, choices, ' +
      'enumerated options). The UI renders a form and the user submits their ' +
      'answer as a new chat message. Call this BEFORE generating a script if ' +
      'you need clarification — do not guess.',
    inputSchema: z.object({
      reason: z
        .string()
        .min(1)
        .describe('One-sentence explanation of why this info is needed.'),
      fields: z
        .array(
          z.object({
            name: z
              .string()
              .min(1)
              .describe('Machine-readable key, lower_snake_case.'),
            label: z.string().min(1).describe('Human-readable label.'),
            type: z.enum(['text', 'number', 'select']).default('text'),
            options: z
              .array(z.string())
              .optional()
              .describe('Required when type is "select".'),
            required: z.boolean().default(true),
          }),
        )
        .min(1)
        .max(10),
    }),
    execute: async ({ reason, fields }) => ({
      success: true,
      prompted: true,
      reason,
      fieldNames: fields.map((f) => f.name),
    }),
  });
}
