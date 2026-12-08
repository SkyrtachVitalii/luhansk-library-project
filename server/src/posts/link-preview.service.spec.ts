import { BadRequestException } from '@nestjs/common';
import dns from 'node:dns';
import {
  isPrivateOrReservedIp,
  LinkPreviewService,
} from './link-preview.service';

describe('LinkPreviewService', () => {
  let service: LinkPreviewService;
  const originalFetch = global.fetch;

  beforeEach(() => {
    service = new LinkPreviewService();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    global.fetch = originalFetch;
  });

  it('detects private and reserved IPv4/IPv6 addresses', () => {
    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('10.0.0.5')).toBe(true);
    expect(isPrivateOrReservedIp('172.16.1.1')).toBe(true);
    expect(isPrivateOrReservedIp('192.168.1.10')).toBe(true);
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedIp('::1')).toBe(true);
    expect(isPrivateOrReservedIp('fc00::1')).toBe(true);
    expect(isPrivateOrReservedIp('::ffff:127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('93.184.216.34')).toBe(false);
  });

  it('blocks localhost and private DNS resolution (SSRF protection)', async () => {
    await expect(
      service.fetchPreview('http://localhost:5000/api/health'),
    ).rejects.toThrow(BadRequestException);

    (
      jest.spyOn(dns.promises, 'lookup') as unknown as jest.Mock<
        Promise<dns.LookupAddress[]>
      >
    ).mockResolvedValue([{ address: '169.254.169.254', family: 4 }]);

    await expect(
      service.fetchPreview('https://internal-metadata.example.com'),
    ).rejects.toThrow(BadRequestException);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('extracts OpenGraph metadata for public HTML pages', async () => {
    (
      jest.spyOn(dns.promises, 'lookup') as unknown as jest.Mock<
        Promise<dns.LookupAddress[]>
      >
    ).mockResolvedValue([{ address: '93.184.216.34', family: 4 }]);

    const html = `
      <!doctype html>
      <html>
        <head>
          <title>Fallback Title</title>
          <meta property="og:title" content="Бібліотечний проєкт &amp; подія" />
          <meta property="og:description" content="Опис проєкту" />
          <meta property="og:image" content="/images/banner.jpg" />
          <meta property="og:site_name" content="ЛОУНБ" />
        </head>
      </html>
    `;

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
      body: null,
      text: () => Promise.resolve(html),
    });

    const result = await service.fetchPreview('https://example.org/news/1');

    expect(result).toEqual({
      url: 'https://example.org/news/1',
      title: 'Бібліотечний проєкт & подія',
      description: 'Опис проєкту',
      image: 'https://example.org/images/banner.jpg',
      siteName: 'ЛОУНБ',
    });
  });

  it('blocks redirects to private IP addresses', async () => {
    const lookupSpy = jest.spyOn(
      dns.promises,
      'lookup',
    ) as unknown as jest.Mock<Promise<dns.LookupAddress[]>>;
    lookupSpy.mockResolvedValueOnce([{ address: '93.184.216.34', family: 4 }]);
    lookupSpy.mockResolvedValueOnce([{ address: '127.0.0.1', family: 4 }]);

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 302,
      headers: new Headers({
        location: 'http://internal.redirect.example/admin',
      }),
    });

    await expect(
      service.fetchPreview('https://example.org/redirect'),
    ).rejects.toThrow(BadRequestException);
  });
});
