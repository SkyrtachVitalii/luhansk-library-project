import { BadRequestException } from '@nestjs/common';
import { UnilibClientService } from './unilib-client.service';
import {
  assertSafeSqlIdentifier,
  UnilibUnfService,
} from './unilib-unf.service';

describe('UnilibUnfService', () => {
  let service: UnilibUnfService;
  let queryMock: jest.Mock;

  beforeEach(() => {
    queryMock = jest.fn();
    const mockClient = {
      query: queryMock,
      queryOne: jest.fn(),
    } as unknown as UnilibClientService;

    service = new UnilibUnfService(mockClient);
  });

  describe('assertSafeSqlIdentifier', () => {
    it('allows valid alphanumeric and underscore identifiers', () => {
      expect(assertSafeSqlIdentifier('descrip_2')).toBe('DESCRIP_2');
      expect(assertSafeSqlIdentifier('R_SYS_STR50')).toBe('R_SYS_STR50');
    });

    it('rejects SQL injection attempts in identifier metadata', () => {
      expect(() =>
        assertSafeSqlIdentifier('DESCRIP_2; DROP TABLE USERS'),
      ).toThrow(BadRequestException);
    });
  });

  describe('prepareSearchValue', () => {
    it('wraps multi-word input without wildcards into *WORD* tokens', () => {
      expect(
        service.prepareSearchValue('Історія   України', '[200a] like <data>'),
      ).toBe('*ІСТОРІЯ* *УКРАЇНИ*');
    });

    it('preserves explicit wildcards and inventory numbers (899)', () => {
      expect(service.prepareSearchValue('андр*', '[700a] like <data>')).toBe(
        'АНДР*',
      );
      expect(
        service.prepareSearchValue('*історія*', '[200a] like <data>'),
      ).toBe('*ІСТОРІЯ*');
      expect(service.prepareSearchValue('12345', '[899p] = <data>')).toBe(
        '12345',
      );
    });
  });

  describe('compileSearchQuery', () => {
    beforeEach(() => {
      queryMock.mockImplementation((sql: string) => {
        if (sql.includes('FROM OPTIONS')) {
          return Promise.resolve([
            {
              recno: 200,
              title: 'Шифр зберігання',
              memo: '[899b] = "<data>"',
            },
            {
              recno: 201,
              title: 'Інвентарний номер',
              memo: '[899p] = "<data>"',
            },
            {
              recno: 202,
              title: 'Автор',
              memo: '[700a] "<data>" or [701a] "<data>"',
            },
            {
              recno: 203,
              title: 'Назва',
              memo: '[200a] "<data>"',
            },
          ]);
        }

        if (sql.includes('FROM UNF_1')) {
          return Promise.resolve([
            {
              rm_index: '200',
              rm_field: null,
              table_name: 'DESCRIP_2',
              field_name: 'REF_HEADINGS_18',
              field_type: 'HEADINGS_18',
              field_num: null,
              bg: null,
              ed: null,
              rep: null,
            },
            {
              rm_index: '200',
              rm_field: 'a',
              table_name: 'HEADINGS_18',
              field_name: 'START_DATA',
              field_type: 'STR255',
              field_num: 1,
              bg: null,
              ed: null,
              rep: null,
            },
            {
              rm_index: '700',
              rm_field: null,
              table_name: 'DESCRIP_2',
              field_name: 'REF_AUTHORS_16',
              field_type: 'AUTHORS_16',
              field_num: null,
              bg: null,
              ed: null,
              rep: null,
            },
            {
              rm_index: '700',
              rm_field: 'a',
              table_name: 'AUTHORS_16',
              field_name: 'A_NAME',
              field_type: 'R_SYS_STR255',
              field_num: 1,
              bg: null,
              ed: null,
              rep: null,
            },
            {
              rm_index: '899',
              rm_field: null,
              table_name: 'DESCRIP_2',
              field_name: 'REF_LOCATIONS_23',
              field_type: 'LOCATIONS_23',
              field_num: null,
              bg: null,
              ed: null,
              rep: null,
            },
            {
              rm_index: '899',
              rm_field: 'p',
              table_name: 'LOCATIONS_23',
              field_name: 'INVNUM',
              field_type: 'STR20',
              field_num: 2,
              bg: null,
              ed: null,
              rep: null,
            },
            {
              rm_index: '856',
              rm_field: null,
              table_name: 'DESCRIP_2',
              field_name: 'REF_ELECTR_RES_27',
              field_type: 'ELECTR_RES_27',
              field_num: null,
              bg: null,
              ed: null,
              rep: null,
            },
          ]);
        }

        if (sql.includes('FROM INVTYPES_52')) {
          return Promise.resolve([
            { recno_52: 1, prefix: null, itype: 'n00' },
            { recno_52: 2, prefix: 'П', itype: 'n0s' },
          ]);
        }

        return Promise.resolve([]);
      });
    });

    it('compiles parameterized SQL with prefix STARTING for trailing * and LIKE for wrapped words', async () => {
      const compiled = await service.compileSearchQuery({
        resourceType: 'books',
        onlyElectronic: true,
        fields: {
          '203': 'історія*',
        },
      });

      expect(compiled.whereSql).toContain("a.STATUS STARTING 'e'");
      expect(compiled.whereSql).toContain(
        "SUBSTRING(a.STATUS FROM 3 FOR 1) = 'm'",
      );
      expect(compiled.whereSql).toContain('a.REF_ELECTR_RES_27 IS NOT NULL');
      expect(compiled.whereSql).toContain(
        'EXISTS (SELECT NULL FROM HEADINGS_18 WHERE UPPER(CAST(START_DATA AS STRHUGE4096)) STARTING UPPER(CAST(? AS STRHUGE4096)) AND RECNO2 = a.RECNO_2)',
      );
      expect(compiled.params).toEqual(['ІСТОРІЯ']);
    });

    it('compiles R_SYS_ subtable query with positional parameters and never interpolates values', async () => {
      const compiled = await service.compileSearchQuery({
        resourceType: 'all',
        onlyElectronic: false,
        fields: {
          '202': "'; DROP TABLE DESCRIP_2; --",
        },
      });

      expect(compiled.whereSql).not.toContain('DROP TABLE');
      expect(compiled.whereSql).toContain('FROM R_SYS_STR255 x');
      expect(compiled.params[0]).toContain("'; DROP TABLE DESCRIP_2; --");
    });

    it('encodes and decodes inventory numbers via INVTYPES_52', async () => {
      const encoded = await service.codeByInvnum('П123');
      expect(encoded).toBe('20000000123');

      const decoded = await service.invnumByCode('20000000123');
      expect(decoded).toBe('П123');
    });

    it('throws BadRequestException for unknown search field key', async () => {
      await expect(
        service.compileSearchQuery({
          resourceType: 'all',
          onlyElectronic: false,
          fields: { '999': 'test' },
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
