import { tokenFromCookieHeader } from './auth.guard';

describe('tokenFromCookieHeader', () => {
  it('returns undefined when the header is missing', () => {
    expect(tokenFromCookieHeader(undefined)).toBeUndefined();
    expect(tokenFromCookieHeader('')).toBeUndefined();
  });

  it('extracts token from a single cookie', () => {
    expect(tokenFromCookieHeader('token=abc.def.ghi')).toBe('abc.def.ghi');
  });

  it('extracts token among other cookies', () => {
    expect(
      tokenFromCookieHeader('theme=dark; token=abc.def.ghi; sid=1'),
    ).toBe('abc.def.ghi');
  });

  it('returns undefined when token cookie is absent', () => {
    expect(tokenFromCookieHeader('theme=dark; sid=1')).toBeUndefined();
  });
});
