import { describe, expect, it } from 'vitest';
import {
  HttpApiError,
  describeHttpError,
  errorSupportDetails,
  problemMessage,
  toErrorBanner,
} from './http-client';

describe('problemMessage', () => {
  it('names the offending fields when the API rejects a request for validation', () => {
    expect(
      problemMessage({
        status: 400,
        code: 'VALIDATION_FAILED',
        detail: 'One or more request fields are invalid.',
        errors: ['name: size must be between 0 and 160'],
      }),
    ).toBe('One or more request fields are invalid. name: size must be between 0 and 160');
    expect(problemMessage({ status: 502, title: 'Bad Gateway' })).toBe('Bad Gateway');
    expect(problemMessage({ status: 400, detail: 'Plain detail', errors: [] })).toBe('Plain detail');
  });
});

describe('describeHttpError (COPY-001, COPY-002)', () => {
  it('returns the human sentence only — never the backend code or the request id', () => {
    const error = new HttpApiError({
      status: 401,
      code: 'INVALID_CREDENTIALS',
      requestId: '240e948b-1c6a-4a64-891a-e975e492ce95',
      message: 'Invalid email or password.',
    });

    const text = describeHttpError(error);

    expect(text).toBe('Invalid email or password.');
    expect(text).not.toContain(error.code);
    expect(text).not.toContain('240e948b-1c6a-4a64-891a-e975e492ce95');
    expect(text).not.toMatch(/INVALID_CREDENTIALS|request [0-9a-f-]{8,}/);
  });

  it('turns a dropped connection into a sentence that says what to do', () => {
    const text = describeHttpError(new TypeError('Failed to fetch'));

    expect(text).not.toContain('Failed to fetch');
    expect(text).toMatch(/try again/i);
  });

  it('never surfaces the raw fallback for a non-JSON error response', () => {
    const error = new HttpApiError({
      status: 502,
      code: 'HTTP_ERROR',
      message: 'The studio answered with an unexpected error. Please try again in a moment.',
    });

    expect(describeHttpError(error)).not.toMatch(/Backend request failed/);
    expect(describeHttpError(error)).toMatch(/try again/i);
  });

  it('keeps the code and request id available behind "Details for support"', () => {
    const error = new HttpApiError({
      status: 409,
      code: 'EMAIL_ALREADY_EXISTS',
      requestId: 'abc12345-0000-4000-8000-000000000000',
      message: 'Email is already registered.',
    });

    const banner = toErrorBanner(error);

    expect(banner.message).toBe('Email is already registered.');
    expect(banner.details).toContain('EMAIL_ALREADY_EXISTS');
    expect(banner.details).toContain('request abc12345-0000-4000-8000-000000000000');
    expect(banner.message).not.toContain('EMAIL_ALREADY_EXISTS');
  });

  it('has no support details for a local network failure, and reports HTTP status for opaque answers', () => {
    expect(errorSupportDetails(new TypeError('Failed to fetch'))).toBeNull();
    expect(errorSupportDetails(new HttpApiError({ status: 502, message: 'Unexpected' }))).toBe('HTTP 502');
  });
});
