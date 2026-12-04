import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * Transforms ISO control JSON into SOA configuration format
 */

type ISOControl = {
  title: string;
  control_objective: string | null;
  closure: string;
  isApplicable: boolean | null;
};

type SOAColumn = {
  name: string;
  type: 'string' | 'boolean' | 'text';
};

type SOAQuestion = {
  id: string;
  text: string;
  columnMapping: {
    title: string;
    closure: string;
    control_objective: string | null;
    isApplicable: boolean | null;
    justification: string | null;
  };
};

type SOAConfiguration = {
  columns: SOAColumn[];
  questions: SOAQuestion[];
};

export function transformISOConfigToSOA(
  controls: ISOControl[],
): SOAConfiguration {
  const columns: SOAColumn[] = [
    { name: 'closure', type: 'string' },
    { name: 'title', type: 'string' },
    { name: 'control_objective', type: 'string' },
    { name: 'isApplicable', type: 'boolean' },
    { name: 'justification', type: 'string' },
  ];

  const questions: SOAQuestion[] = controls
    .filter((control) => {
      return (
        control.title &&
        control.control_objective !== null &&
        control.control_objective.trim() !== ''
      );
    })
    .map((control, index) => {
      const id = `iso-control-${index}-${control.title.toLowerCase().replace(/\s+/g, '-').slice(0, 30)}`;

      return {
        id,
        text: control.control_objective || control.title,
        columnMapping: {
          closure: control.closure,
          title: control.title,
          control_objective: control.control_objective,
          isApplicable: control.isApplicable ?? null,
          justification: null,
        },
      };
    });

  return {
    columns,
    questions,
  };
}

/**
 * Candidate locations of the ISO seed JSON, most likely first.
 *
 * - Built API: nest-cli.json copies soa/seedJson/** next to the compiled code
 *   (dist/apps/api/src/soa/seedJson), so the path relative to __dirname works.
 * - ts-node / jest / bun on source: __dirname is src/soa/utils, same relative path.
 * - Older layouts: dist/src -> src rewrite, and cwd-based fallbacks
 *   (cwd = apps/api in dev, cwd = /app in the Docker image).
 */
export function isoConfigCandidatePaths(
  dirname: string = __dirname,
  cwd: string = process.cwd(),
): string[] {
  const rel = '../seedJson/ISO/config.json';
  return Array.from(
    new Set([
      join(dirname, rel),
      join(dirname.replace(/dist[\\/]src/, 'src'), rel),
      join(cwd, 'src/soa/seedJson/ISO/config.json'),
      join(cwd, 'apps/api/src/soa/seedJson/ISO/config.json'),
    ]),
  );
}

/**
 * Loads and transforms ISO config JSON file
 */
export async function loadISOConfig(): Promise<SOAConfiguration> {
  // fs.readFileSync instead of import to avoid ESM import attribute issues.
  const tried = isoConfigCandidatePaths();
  let lastError: unknown;
  for (const configPath of tried) {
    try {
      const configContent = readFileSync(configPath, 'utf-8');
      const isoControls: ISOControl[] = JSON.parse(configContent);
      return transformISOConfigToSOA(isoControls);
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(
    `Failed to load ISO config: ${lastError instanceof Error ? lastError.message : 'Unknown error'}. ` +
      `Tried paths: ${tried.join(', ')}`,
  );
}
