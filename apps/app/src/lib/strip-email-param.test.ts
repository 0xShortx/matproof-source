import { describe, expect, it } from 'vitest';
import { stripEmailFromPostHogEvent, stripEmailParam } from './strip-email-param';

describe('stripEmailParam', () => {
  it('removes email and keeps other params', () => {
    expect(
      stripEmailParam('https://app.matproof.com/en/auth?product=compliance&email=a%2Bb%40x.com&placement=home_hero'),
    ).toBe('https://app.matproof.com/en/auth?product=compliance&placement=home_hero');
    expect(stripEmailParam('/en/auth?email=a@x.com')).toBe('/en/auth');
  });

  it('leaves URLs without email unchanged', () => {
    expect(stripEmailParam('https://app.matproof.com/en/auth?product=compliance')).toBe(
      'https://app.matproof.com/en/auth?product=compliance',
    );
    expect(stripEmailParam(undefined)).toBeUndefined();
  });

  it('cleans PostHog event URL properties', () => {
    const event = stripEmailFromPostHogEvent({
      properties: {
        $current_url: 'https://app.matproof.com/en/auth?email=a@x.com&utm_source=x',
        $referrer: 'https://matproof.com/contact?email=a@x.com',
        other: 'email=a@x.com',
      },
      $set_once: { $initial_current_url: 'https://app.matproof.com/auth?email=a@x.com' },
    });
    expect(event.properties?.$current_url).toBe('https://app.matproof.com/en/auth?utm_source=x');
    expect(event.properties?.$referrer).toBe('https://matproof.com/contact');
    expect(event.$set_once?.$initial_current_url).toBe('https://app.matproof.com/auth');
  });
});
