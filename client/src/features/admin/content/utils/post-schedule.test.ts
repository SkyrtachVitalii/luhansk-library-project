import {
  formatAdminDateTime,
  fromDateTimeLocalInputValue,
  getDefaultScheduledLocalValue,
  isIsoInFuture,
  isPostScheduled,
  toDateTimeLocalInputValue,
} from './post-schedule';

describe('post-schedule utilities', () => {
  it('detects future ISO timestamps and scheduled posts accurately', () => {
    const now = new Date('2026-12-08T12:00:00.000Z');

    expect(isIsoInFuture('2026-12-08T12:05:00.000Z', now)).toBe(true);
    expect(isIsoInFuture('2026-12-08T11:55:00.000Z', now)).toBe(false);
    expect(isIsoInFuture(null, now)).toBe(false);
    expect(isIsoInFuture('invalid', now)).toBe(false);

    expect(
      isPostScheduled(
        { status: 'published', publishedAt: '2026-12-08T13:00:00.000Z' },
        now,
      ),
    ).toBe(true);
    expect(
      isPostScheduled(
        { status: 'draft', publishedAt: '2026-12-08T13:00:00.000Z' },
        now,
      ),
    ).toBe(false);
    expect(
      isPostScheduled(
        { status: 'published', publishedAt: '2026-12-08T11:00:00.000Z' },
        now,
      ),
    ).toBe(false);
  });

  it('round-trips local datetime input value to ISO UTC and back', () => {
    const localInput = '2026-12-25T14:30';
    const iso = fromDateTimeLocalInputValue(localInput);

    expect(iso).not.toBeNull();
    expect(toDateTimeLocalInputValue(iso)).toBe(localInput);
    expect(fromDateTimeLocalInputValue('')).toBeNull();
    expect(fromDateTimeLocalInputValue('2026-02-31T10:00')).toBeNull();
    expect(toDateTimeLocalInputValue(null)).toBe('');
  });

  it('computes default next-hour local input and formats admin date-time', () => {
    const now = new Date(2026, 11, 8, 14, 25, 0, 0);
    expect(getDefaultScheduledLocalValue(now)).toBe('2026-12-08T15:00');
    expect(formatAdminDateTime(null)).toBe('—');
    expect(formatAdminDateTime('2026-12-08T12:00:00.000Z')).not.toBe('—');
  });
});
