import { describe, expect, it } from 'vitest';

import {
  companyProfileFromContext,
  emptyProfileFields,
  ONBOARDING_PROFILE_QUESTIONS,
  splitList,
} from './company-profile-from-context';

const Q = ONBOARDING_PROFILE_QUESTIONS;

describe('company-profile-from-context', () => {
  it('maps the onboarding questions to the setup step wording', () => {
    expect(Q.description).toBe('Describe your company in a few sentences');
    expect(Q.industry).toBe('What industry is your company in?');
    expect(Q.teamSize).toBe('How many employees do you have?');
    expect(Q.dataTypes).toBe('What types of data do you handle?');
    expect(Q.hosting).toBe('Where do you host your applications and data?');
    expect(Q.software).toBe('What software do you use?');
  });

  it('builds the profile from full Context answers', () => {
    const profile = companyProfileFromContext([
      { question: Q.description, answer: '  We build payroll software.  ' },
      { question: Q.industry, answer: 'FinTech' },
      { question: Q.teamSize, answer: '42' },
      { question: Q.dataTypes, answer: 'Customer PII, Payment data;Employee records' },
      { question: Q.hosting, answer: 'AWS, Hetzner' },
      { question: Q.software, answer: 'Slack\nGitHub' },
      { question: 'Who are your C-Suite executives?', answer: '[{"name":"A","title":"CEO"}]' },
    ]);

    expect(profile).toEqual({
      description: 'We build payroll software.',
      industry: 'FinTech',
      teamSize: '42',
      dataTypes: ['Customer PII', 'Payment data', 'Employee records'],
      infrastructure: ['AWS', 'Hetzner', 'Slack', 'GitHub'],
    });
    expect(emptyProfileFields(profile)).toEqual([]);
  });

  it('returns nulls and empty lists when answers are missing or blank', () => {
    const profile = companyProfileFromContext([{ question: Q.industry, answer: '   ' }]);

    expect(profile).toEqual({
      description: null,
      industry: null,
      teamSize: null,
      dataTypes: [],
      infrastructure: [],
    });
    expect(emptyProfileFields(profile)).toEqual([
      'description',
      'industry',
      'teamSize',
      'dataTypes',
      'infrastructure',
    ]);
  });

  it('falls back to legacy companyDetails only for fields Context does not answer', () => {
    const profile = companyProfileFromContext([{ question: Q.industry, answer: 'SaaS' }], {
      companyDescription: 'Legacy description',
      industry: 'Healthcare',
      teamSize: '10',
      dataTypes: ['Health data'],
      infrastructure: 'GCP, Azure',
    });

    expect(profile).toEqual({
      description: 'Legacy description',
      industry: 'SaaS',
      teamSize: '10',
      dataTypes: ['Health data'],
      infrastructure: ['GCP', 'Azure'],
    });
  });

  it('splits lists, drops empty items, parses JSON arrays and applies limits', () => {
    expect(splitList(' a, ,b;;c\n', 10)).toEqual(['a', 'b', 'c']);
    expect(splitList('["x", {"name": "y"}, ""]', 10)).toEqual(['x', 'y']);
    expect(splitList('[not json', 10)).toEqual(['[not json']);
    expect(splitList(null, 10)).toEqual([]);

    const many = Array.from({ length: 40 }, (_, i) => `item${i}`).join(',');
    expect(splitList(many, 25)).toHaveLength(25);

    const profile = companyProfileFromContext([
      { question: Q.hosting, answer: many },
      { question: Q.software, answer: many },
    ]);
    expect(profile.infrastructure).toHaveLength(30);
  });
});
