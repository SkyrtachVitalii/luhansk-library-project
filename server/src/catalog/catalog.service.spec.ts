import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import {
  CatalogService,
  FALLBACK_CATALOG_FIELDS,
  normalizeUkrainianFieldLabel,
} from './catalog.service';
import type { UnilibClientService } from './unilib-client.service';
import type { UnilibFilesService } from './unilib-files.service';
import type { UnilibUnfService } from './unilib-unf.service';

describe('CatalogService', () => {
  let service: CatalogService;
  let mockClient: {
    isConfigured: jest.Mock;
    getConfig: jest.Mock;
    query: jest.Mock;
    queryOne: jest.Mock;
    executeTransaction: jest.Mock;
    ping: jest.Mock;
  };
  let mockUnf: {
    getSearchOptions: jest.Mock;
    getUnfField: jest.Mock;
    compileSearchQuery: jest.Mock;
    invnumByCode: jest.Mock;
    clearCache: jest.Mock;
    getCachedFieldsCount: jest.Mock;
  };
  let mockFiles: {
    downloadElectronicFile: jest.Mock;
  };

  beforeEach(() => {
    mockClient = {
      isConfigured: jest.fn().mockReturnValue(true),
      getConfig: jest.fn().mockReturnValue({
        host: 'localhost',
        port: 3050,
        database: 'unilib',
        user: 'SYSDBA',
        password: 'pwd',
        charset: 'UTF8',
        booksDir: null,
        writeStats: false,
        timeoutMs: 8000,
      }),
      query: jest.fn(),
      queryOne: jest.fn(),
      executeTransaction: jest.fn(),
      ping: jest.fn(),
    };

    mockUnf = {
      getSearchOptions: jest.fn(),
      getUnfField: jest.fn(),
      compileSearchQuery: jest.fn(),
      invnumByCode: jest.fn().mockResolvedValue('12345'),
      clearCache: jest.fn(),
      getCachedFieldsCount: jest.fn().mockReturnValue(11),
    };

    mockFiles = {
      downloadElectronicFile: jest.fn(),
    };

    service = new CatalogService(
      mockClient as unknown as UnilibClientService,
      mockUnf as unknown as UnilibUnfService,
      mockFiles as unknown as UnilibFilesService,
    );
  });

  it('normalizes Russian field labels to Ukrainian', () => {
    expect(normalizeUkrainianFieldLabel('&Место раб. автора')).toBe(
      'Місце роботи автора',
    );
    expect(normalizeUkrainianFieldLabel('&Автор')).toBe('Автор');
  });

  it('returns fallback config when UniLib is not configured', async () => {
    mockClient.isConfigured.mockReturnValue(false);

    const cfg = await service.getConfig();
    expect(cfg.connected).toBe(false);
    expect(cfg.fields).toHaveLength(FALLBACK_CATALOG_FIELDS.length);
    expect(cfg.storageLocations[0]).toEqual({
      value: '',
      label: 'Усі фонди (без уточнень)',
    });
    expect(cfg.storageLocations[1]).toEqual({
      value: 'МБ',
      label: 'Мандрівна бібліотека',
    });
  });

  it('loads dynamic options and storage locations from Firebird', async () => {
    mockUnf.getSearchOptions.mockResolvedValue([
      { recno: 200, title: 'Шифр зберігання', memo: '[899b] = "<data>"' },
      { recno: 210, title: 'Место раб. автора', memo: '[700p] "<data>"' },
    ]);
    mockClient.query.mockResolvedValue([
      { sid: 'МБ', txt: 'Мандрівна бібліотека' },
      { sid: 'ЧЗ', txt: 'Читальний зал' },
    ]);

    const cfg = await service.getConfig();
    expect(cfg.connected).toBe(true);
    expect(cfg.fields[0].type).toBe('select');
    expect(cfg.fields[1].label).toBe('Місце роботи автора');
    expect(cfg.storageLocations).toEqual([
      { value: '', label: 'Усі фонди (без уточнень)' },
      { value: 'МБ', label: 'Мандрівна бібліотека' },
      { value: 'ЧЗ', label: 'Читальний зал' },
    ]);
  });

  it('rejects empty search criteria with BadRequestException', async () => {
    await expect(
      service.search({
        resourceType: 'all',
        onlyElectronic: false,
        fields: {},
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('searches records, formats description, and attaches 856 electronic resources', async () => {
    mockUnf.compileSearchQuery.mockResolvedValue({
      whereSql: "a.STATUS STARTING 'e'",
      params: [],
    });
    mockUnf.getUnfField.mockResolvedValue({
      target: {
        fieldType: 'STR255',
        tableName: 'ELECTR_RES_27',
        fieldNum: 6,
      },
    });
    mockClient.queryOne.mockResolvedValue({ total: 1 });
    mockClient.query
      .mockResolvedValueOnce([
        {
          recno_2: 500,
          rootid: 1,
          status: 'eam0',
          press_marks: '84(4УКР)/Ш-37',
          author: 'Шевченко Т. Г.',
          heading: 'Кобзар',
          rest_info: 'поезії',
          public_year: '2021',
          volumes: '320 с.',
          img: null,
        },
      ])
      .mockResolvedValueOnce([
        {
          recno2: 500,
          recno: 77,
          access_meth: 'l-ftp',
          data: 'kobzar.pdf',
          url: null,
          f_indicator: ' 1',
        },
      ]);

    const result = await service.search(
      {
        resourceType: 'books',
        fields: { '203': 'Кобзар' },
        page: 1,
        limit: 30,
      },
      { userId: 1, role: Role.user },
    );

    expect(result.meta).toEqual({
      total: 1,
      page: 1,
      limit: 30,
      totalPages: 1,
    });
    expect(result.items[0].pressMarksTop).toBe('84(4УКР)');
    expect(result.items[0].pressMarksRest).toBe('Ш-37');
    expect(result.items[0].electronicResources[0]).toEqual({
      recno: 77,
      type: 'file',
      label: 'kobzar.pdf',
      url: null,
      requiresAuth: true,
    });
  });

  it('throws NotFoundException when record does not exist', async () => {
    mockClient.queryOne.mockResolvedValue(null);

    await expect(service.getRecordById(999999)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('exports HTML-escaped Word document buffer', async () => {
    mockUnf.getUnfField.mockResolvedValue(null);
    mockClient.query.mockResolvedValue([
      {
        recno_2: 10,
        rootid: 1,
        status: 'eam0',
        press_marks: '004/Т-11',
        author: '<script>alert(1)</script>',
        heading: 'Безпечний тест',
        rest_info: null,
        public_year: '2024',
        volumes: '100 с.',
        img: null,
      },
    ]);

    const doc = await service.exportRecords([10]);
    const text = doc.toString('utf8');
    expect(text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(text).toContain('Безпечний тест');
  });
});
