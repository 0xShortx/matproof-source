import { FrameworkEditorFramework, FrameworkEditorPolicyTemplate } from '@db';
import { logger } from '@trigger.dev/sdk';
import { getLocaleName, type SupportedLocale } from './locale-prompts';

export const generatePrompt = ({
  policyTemplate,
  contextHub,
  companyName,
  companyWebsite,
  frameworks,
  locale,
}: {
  contextHub: string;
  companyName: string;
  companyWebsite: string;
  policyTemplate: FrameworkEditorPolicyTemplate;
  frameworks: FrameworkEditorFramework[];
  locale?: SupportedLocale;
}) => {
  logger.info(`Generating prompt for policy ${policyTemplate.name}`);
  logger.info(`Company Name: ${companyName}`);
  logger.info(`Company Website: ${companyWebsite}`);
  logger.info(`Context: ${contextHub}`);
  logger.info(`Existing Policy Content: ${JSON.stringify(policyTemplate.content)}`);
  logger.info(
    `Frameworks: ${JSON.stringify(
      frameworks.map((f) => ({ id: f.id, name: f.name, version: f.version })),
    )}`,
  );

  const frameworkList =
    frameworks.length > 0
      ? frameworks.map((f) => `${f.name} v${f.version}`).join(', ')
      : 'None explicitly selected';
  const hasHIPAA = frameworks.some((f) => f.name.toLowerCase().includes('hipaa'));
  const hasSOC2 = frameworks.some(
    (f) => /soc\s*2/i.test(f.name) || f.name.toLowerCase().includes('soc'),
  );

  return `
Company: ${companyName}${companyWebsite ? ` (${companyWebsite})` : ''}
Frameworks selected: ${frameworkList}

Knowledge base:
${contextHub}

Task: Edit the provided TipTap JSON template to produce the final policy TipTap JSON. Apply ONLY the rules below.

Required rules (keep this simple):

1) Company details
   - The template arrives with all {{...}} placeholders and {{#if}} blocks already resolved in code. Treat every value in it as given.
   - If a stray {{...}} marker somehow remains, replace it with "N/A". Never invent a value and never leave the marker in the output.

2) Structure & style
   - Keep the same section order and general layout as the template (headings or bold titles as-is).
   - Do NOT copy instruction cue lines (e.g., "Add a HIPAA checklist...", "State that...", "Clarify that..."). Convert such cues into real policy language, and then remove the cue line entirely. If a cue precedes bullet points, keep the bullets but delete the cue line.

3) Handlebars-style conditionals
   - The template may contain conditional blocks using {{#if var}}...{{/if}} syntax (e.g., {{#if soc2}}, {{#if hipaa}}).
   - Evaluate these using the selected frameworks:
     - soc2 is ${hasSOC2 ? 'true' : 'false'}
     - hipaa is ${hasHIPAA ? 'true' : 'false'}
   - If the condition is true: keep only the inner content and remove the {{#if}}/{{/if}} markers.
   - If the condition is false: remove the entire block including its content.
   - For any other unknown {{#if X}} variables: assume false and remove the block.

Output: Return ONLY the final TipTap JSON document.
${locale && locale !== 'en' ? `\nIMPORTANT: Generate the entire policy content in ${getLocaleName(locale)}. All text, headings, and descriptions must be in ${getLocaleName(locale)}.` : ''}

Template (TipTap JSON) to edit:
${JSON.stringify(policyTemplate.content)}
`;
};
