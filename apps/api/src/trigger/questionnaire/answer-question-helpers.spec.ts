// generateAnswerFromContent must tell a provider FAILURE apart from "no
// evidence". Prod 21.11.2026: the OpenAI key ran out of credits, every
// generateText call threw, the error went to the Trigger.dev SDK logger (which
// prints nothing inside the Nest API), and the UI showed "Could Not Find
// Answer" for all 20 sample questions with nothing in the logs.

const generateTextMock = jest.fn();
const loggerErrorMock = jest.fn();

jest.mock('ai', () => ({
  generateText: (...args: unknown[]) => generateTextMock(...args),
}));

jest.mock('@matproof/ai', () => ({
  aiModel: () => ({}),
  STANDARD_ROUTING: { confidential: false, provider: 'standard' },
}));

jest.mock('../../vector-store/lib', () => ({
  findSimilarContent: jest.fn(),
  findSimilarContentBatch: jest.fn(),
}));

jest.mock('../../ai/confidential-routing', () => ({
  resolveAiRouting: jest.fn(),
}));

jest.mock('../../vector-store/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: (...args: unknown[]) => loggerErrorMock(...args),
  },
}));

import { generateAnswerFromContent } from './answer-question-helpers';
import type { SimilarContentResult } from '../../vector-store/lib';

const content: SimilarContentResult[] = [
  {
    id: 'policy_pol_1_chunk0',
    score: 0.71,
    content: 'All employees must use MFA for remote access.',
    sourceType: 'policy',
    sourceId: 'pol_1',
    policyName: 'Access Control & Least Privilege',
  },
];

describe('generateAnswerFromContent', () => {
  beforeEach(() => {
    generateTextMock.mockReset();
    loggerErrorMock.mockReset();
  });

  it('returns the answer and sources on success', async () => {
    generateTextMock.mockResolvedValue({ text: 'Yes, we require MFA.' });
    const r = await generateAnswerFromContent('Is MFA required?', content);
    expect(r.answer).toBe('Yes, we require MFA.');
    expect(r.sources.length).toBe(1);
    expect(r.error).toBeUndefined();
  });

  it('returns null WITHOUT error when the model finds no evidence', async () => {
    generateTextMock.mockResolvedValue({ text: 'N/A - no evidence found' });
    const r = await generateAnswerFromContent('Is MFA required?', content);
    expect(r.answer).toBeNull();
    expect(r.error).toBeUndefined();
    expect(loggerErrorMock).not.toHaveBeenCalled();
  });

  it('flags and logs a provider failure instead of hiding it', async () => {
    generateTextMock.mockRejectedValue(
      new Error('Failed after 3 attempts. Last error: You have no credits remaining.'),
    );
    const r = await generateAnswerFromContent('Is MFA required?', content);
    expect(r.answer).toBeNull();
    expect(r.error).toContain('no credits remaining');
    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Failed to generate answer from content',
      expect.objectContaining({ error: expect.stringContaining('no credits') }),
    );
  });

  it('returns null without calling the model when there is no content', async () => {
    const r = await generateAnswerFromContent('Is MFA required?', []);
    expect(r).toEqual({ answer: null, sources: [] });
    expect(generateTextMock).not.toHaveBeenCalled();
  });
});
