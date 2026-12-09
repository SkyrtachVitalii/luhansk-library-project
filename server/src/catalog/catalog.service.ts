import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { JwtPayload } from '../auth/auth.types';
import { UnilibClientService } from './unilib-client.service';
import { UnilibFilesService } from './unilib-files.service';
import {
  assertSafeSqlIdentifier,
  UnilibUnfService,
} from './unilib-unf.service';
import type {
  CatalogConfigResponse,
  CatalogElectronicResource,
  CatalogFieldDefinition,
  CatalogFieldSemanticKey,
  CatalogHoldingItem,
  CatalogRecordDetail,
  CatalogRecordItem,
  CatalogResourceTypeOption,
  CatalogSearchResult,
  CatalogSortField,
  CatalogSortOption,
  CatalogSortOrder,
  CatalogStatusResponse,
  CatalogStorageLocation,
  DownloadableFileResult,
} from './catalog.types';
import type { CatalogSearchDto } from './dto/catalog-search.dto';

interface DescripRow extends Record<string, unknown> {
  recno_2: number;
  rootid: number | null;
  status: string | null;
  press_marks: string | null;
  author: string | null;
  heading: string | null;
  rest_info: string | null;
  public_year: string | null;
  volumes: string | null;
  img: Buffer | null;
}

interface CountRow extends Record<string, unknown> {
  total: number;
}

interface OrgTreeRow extends Record<string, unknown> {
  sid: string | null;
  txt: string | null;
}

interface Electronic856Row extends Record<string, unknown> {
  recno: number;
  recno2: number;
  access_meth: string | null;
  data: string | null;
  url: string | null;
  f_indicator: string | null;
}

interface HoldingRow extends Record<string, unknown> {
  invnum: number | string | null;
  sigla: string | null;
  dep: string | null;
  m_sigla: string | null;
  udate: Date | string | null;
  cnt: number | null;
}

interface TotalsRow extends Record<string, unknown> {
  physical: number;
  analytical: number;
  total: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000;

export const RESOURCE_TYPE_OPTIONS: readonly CatalogResourceTypeOption[] = [
  { value: 'all', label: 'без уточнень' },
  { value: 'books', label: 'Книги та брошури' },
  { value: 'articles', label: 'Статті та аналітика' },
  { value: 'periodicals', label: 'Періодичні видання' },
  { value: 'dissertations', label: 'Автореферати та дисертації' },
  { value: 'other', label: 'Інші види ресурсів' },
];

export const SORT_OPTIONS: readonly CatalogSortOption[] = [
  { value: 'press_marks', label: 'Шифр зберігання' },
  { value: 'author', label: 'Автор' },
  { value: 'heading', label: 'Назва' },
  { value: 'public_year', label: 'Рік видання' },
  { value: 'volumes', label: 'Обсяг' },
];

export const DEFAULT_STORAGE_LOCATIONS: readonly CatalogStorageLocation[] = [
  { value: '', label: 'Усі фонди (без уточнень)' },
  { value: 'МБ', label: 'Мандрівна бібліотека' },
];

export const FALLBACK_CATALOG_FIELDS: readonly CatalogFieldDefinition[] = [
  {
    recno: 200,
    key: '200',
    semanticKey: 'storage',
    label: 'Шифр зберігання',
    type: 'select',
    wide: false,
  },
  {
    recno: 201,
    key: '201',
    semanticKey: 'invnum',
    label: 'Інвентарний номер',
    type: 'text',
    wide: false,
    placeholder: 'Напр., 12345',
  },
  {
    recno: 202,
    key: '202',
    semanticKey: 'author',
    label: 'Автор',
    type: 'text',
    wide: false,
    placeholder: 'Напр., андр*',
  },
  {
    recno: 203,
    key: '203',
    semanticKey: 'title',
    label: 'Назва',
    type: 'text',
    wide: true,
    placeholder: 'Напр., *історія*',
  },
  {
    recno: 204,
    key: '204',
    semanticKey: 'place',
    label: 'Місце видання',
    type: 'text',
    wide: false,
    placeholder: 'Київ',
  },
  {
    recno: 205,
    key: '205',
    semanticKey: 'publisher',
    label: 'Видавництво',
    type: 'text',
    wide: false,
  },
  {
    recno: 206,
    key: '206',
    semanticKey: 'year',
    label: 'Рік видання',
    type: 'text',
    wide: false,
    placeholder: '2020 або 202*',
  },
  {
    recno: 207,
    key: '207',
    semanticKey: 'isbn',
    label: 'ISBN/ISSN',
    type: 'text',
    wide: false,
    placeholder: '978-966-*',
  },
  {
    recno: 208,
    key: '208',
    semanticKey: 'subject',
    label: 'Предметна рубрика',
    type: 'text',
    wide: false,
    placeholder: 'економ*',
  },
  {
    recno: 209,
    key: '209',
    semanticKey: 'classification',
    label: 'Класифікаційні індекси',
    type: 'text',
    wide: false,
  },
  {
    recno: 210,
    key: '210',
    semanticKey: 'workplace',
    label: 'Місце роботи автора',
    type: 'text',
    wide: false,
  },
];

const UKRAINIAN_LABEL_MAP: Readonly<Record<string, string>> = {
  'место раб. автора': 'Місце роботи автора',
  'место работы автора': 'Місце роботи автора',
  'место издания': 'Місце видання',
  издательство: 'Видавництво',
  'год издания': 'Рік видання',
  'шифр хранения': 'Шифр зберігання',
  'инвентарный номер': 'Інвентарний номер',
  автор: 'Автор',
  заглавие: 'Назва',
  название: 'Назва',
  'предметная рубрика': 'Предметна рубрика',
  'классификационные индексы': 'Класифікаційні індекси',
};

const SORT_SQL_MAP: Record<CatalogSortField, string> = {
  press_marks: 'a.PRESS_MARKS',
  author: 'a.AUTHOR',
  heading: 'a.HEADING',
  public_year: '(SELECT RES FROM EXTRACT_INTEGER(a.PUBLIC_YEAR))',
  volumes: '(SELECT RES FROM EXTRACT_INTEGER(a.VOLUMES))',
};

export function normalizeUkrainianFieldLabel(rawTitle: string): string {
  const cleaned = rawTitle.replace(/&/g, '').trim();
  const mapped = UKRAINIAN_LABEL_MAP[cleaned.toLowerCase()];
  return mapped ?? cleaned;
}

function inferSemanticKey(
  memo: string,
  ukLabel: string,
): CatalogFieldSemanticKey {
  const lowerMemo = memo.toLowerCase();
  const lowerLabel = ukLabel.toLowerCase();

  if (lowerMemo.includes('899b') || lowerLabel.includes('шифр')) {
    return 'storage';
  }
  if (lowerMemo.includes('899p') || lowerLabel.includes('інвентар')) {
    return 'invnum';
  }
  if (lowerMemo.includes('200a') || lowerLabel === 'назва') {
    return 'title';
  }
  if (
    lowerMemo.includes('700') ||
    lowerMemo.includes('701') ||
    lowerMemo.includes('710') ||
    lowerLabel === 'автор'
  ) {
    return 'author';
  }
  if (lowerMemo.includes('210d') || lowerLabel.includes('рік')) {
    return 'year';
  }
  if (lowerMemo.includes('210a') || lowerLabel.includes('місце видання')) {
    return 'place';
  }
  if (lowerMemo.includes('210c') || lowerLabel.includes('видавництв')) {
    return 'publisher';
  }
  if (
    lowerMemo.includes('010') ||
    lowerMemo.includes('011') ||
    lowerLabel.includes('isbn')
  ) {
    return 'isbn';
  }
  if (
    lowerMemo.includes('606') ||
    lowerMemo.includes('615') ||
    lowerLabel.includes('рубрик')
  ) {
    return 'subject';
  }
  if (
    lowerMemo.includes('675') ||
    lowerMemo.includes('686') ||
    lowerLabel.includes('індекс')
  ) {
    return 'classification';
  }
  if (lowerLabel.includes('роботи автора')) {
    return 'workplace';
  }

  return 'other';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

@Injectable()
export class CatalogService {
  private readonly logger = new Logger(CatalogService.name);

  private configCache: {
    expiresAt: number;
    fields: CatalogFieldDefinition[];
    storageLocations: CatalogStorageLocation[];
  } | null = null;

  constructor(
    private readonly unilibClient: UnilibClientService,
    private readonly unfService: UnilibUnfService,
    private readonly filesService: UnilibFilesService,
  ) {}

  clearCache(): void {
    this.configCache = null;
    this.unfService.clearCache();
  }

  async getConfig(): Promise<CatalogConfigResponse> {
    if (!this.unilibClient.isConfigured()) {
      return {
        connected: false,
        fields: [...FALLBACK_CATALOG_FIELDS],
        storageLocations: [...DEFAULT_STORAGE_LOCATIONS],
        resourceTypes: [...RESOURCE_TYPE_OPTIONS],
        sortOptions: [...SORT_OPTIONS],
      };
    }

    const now = Date.now();
    if (this.configCache && this.configCache.expiresAt > now) {
      return {
        connected: true,
        fields: this.configCache.fields,
        storageLocations: this.configCache.storageLocations,
        resourceTypes: [...RESOURCE_TYPE_OPTIONS],
        sortOptions: [...SORT_OPTIONS],
      };
    }

    try {
      const options = await this.unfService.getSearchOptions();
      const orgRows = await this.unilibClient.query<OrgTreeRow>(
        `SELECT a.SID, a.TXT
         FROM ORG_TREE_41 a
         WHERE EXISTS (
           SELECT NULL FROM LOCATIONS_23 l
           WHERE l.LS NOT STARTING 'd' AND l.LS NOT STARTING 's' AND l.RECNO41 = a.RECNO_41
         )
           AND a.SID IS NOT NULL
           AND a.MDATE IS NULL
           AND a.STATUS STARTING 'l'
         ORDER BY a.IND`,
      );

      const storageLocations: CatalogStorageLocation[] = [
        ...DEFAULT_STORAGE_LOCATIONS,
      ];
      const seenValues = new Set(storageLocations.map((s) => s.value));

      for (const row of orgRows) {
        const value = row.sid != null ? String(row.sid).trim() : '';
        const label = row.txt != null ? String(row.txt).trim() : '';
        if (!value || !label || seenValues.has(value)) continue;
        seenValues.add(value);
        storageLocations.push({ value, label });
      }

      const fields: CatalogFieldDefinition[] =
        options.length > 0
          ? options.map((opt) => {
              const label = normalizeUkrainianFieldLabel(opt.title);
              const semanticKey = inferSemanticKey(opt.memo, label);
              const isStorageSelect = opt.memo.toLowerCase().includes('899b');
              return {
                recno: opt.recno,
                key: String(opt.recno),
                semanticKey,
                label,
                type: isStorageSelect ? 'select' : 'text',
                wide:
                  opt.memo.toLowerCase().includes('200a') ||
                  semanticKey === 'title',
              };
            })
          : [...FALLBACK_CATALOG_FIELDS];

      this.configCache = {
        expiresAt: now + CACHE_TTL_MS,
        fields,
        storageLocations,
      };

      return {
        connected: true,
        fields,
        storageLocations,
        resourceTypes: [...RESOURCE_TYPE_OPTIONS],
        sortOptions: [...SORT_OPTIONS],
      };
    } catch (error) {
      this.logger.warn(
        `Falling back to static catalog config: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        connected: false,
        fields: [...FALLBACK_CATALOG_FIELDS],
        storageLocations: [...DEFAULT_STORAGE_LOCATIONS],
        resourceTypes: [...RESOURCE_TYPE_OPTIONS],
        sortOptions: [...SORT_OPTIONS],
      };
    }
  }

  private formatBibliographicRecord(
    row: DescripRow,
    electronicResources: CatalogElectronicResource[],
  ): CatalogRecordItem {
    const pressMarks = (row.press_marks ?? '').trim();
    const parts = pressMarks ? pressMarks.split('/') : [];
    const pressMarksTop = parts[0] ?? '';
    const pressMarksRest = parts.slice(1).join(' / ');

    const status = (row.status ?? '').trim();
    const isAnalytical = status.length >= 3 && status[2] === 'a';

    const segments = [row.heading, row.rest_info, row.public_year, row.volumes]
      .map((s) => (s ?? '').trim())
      .filter(Boolean);

    let description = '';
    for (let i = 0; i < segments.length; i += 1) {
      const part = segments[i];
      if (i === 0) {
        description = part;
        continue;
      }
      if (isAnalytical && i === 1) {
        description += ` ${part}`;
        continue;
      }
      const isYearAfterRest =
        !isAnalytical && i === 2 && Boolean(row.rest_info);
      const separator = isYearAfterRest ? ', ' : ' — ';
      description += `${separator}${part}`;
    }

    const coverDataUrl =
      Buffer.isBuffer(row.img) && row.img.length > 0
        ? `data:image/jpeg;base64,${row.img.toString('base64')}`
        : null;

    return {
      recno2: Number(row.recno_2),
      rootId: row.rootid != null ? Number(row.rootid) : null,
      status,
      pressMarksTop,
      pressMarksRest,
      author: row.author?.trim() || null,
      heading: (row.heading ?? '').trim(),
      restInfo: row.rest_info?.trim() || null,
      publicYear: row.public_year?.trim() || null,
      volumes: row.volumes?.trim() || null,
      description,
      coverDataUrl,
      electronicResources,
    };
  }

  private async loadElectronicResourcesMap(
    recno2List: number[],
    isAuthenticated: boolean,
  ): Promise<Map<number, CatalogElectronicResource[]>> {
    const map = new Map<number, CatalogElectronicResource[]>();
    if (recno2List.length === 0) return map;

    const unf856f = await this.unfService.getUnfField('856', 'f');
    if (!unf856f) return map;

    const subTable = assertSafeSqlIdentifier(unf856f.target.fieldType);
    const parentTable = assertSafeSqlIdentifier(unf856f.target.tableName);
    const fieldNum = Number(unf856f.target.fieldNum);
    if (!Number.isInteger(fieldNum)) return map;

    const placeholders = recno2List.map(() => '?').join(', ');
    const rows = await this.unilibClient.query<Electronic856Row>(
      `SELECT e.RECNO2, b.RECNO, e.ACCESS_METH, b.DATA, e.URL, e.F_INDICATOR
       FROM ${subTable} b
       RIGHT JOIN ${parentTable} e
         ON b.LINK = e.RECNO_27 AND b.LFIELD = ? AND b.LTABLE = 27
       WHERE e.F_INDICATOR NOT LIKE '_0'
         AND e.F_INDICATOR NOT LIKE '_ '
         AND e.RECNO2 IN (${placeholders})`,
      [fieldNum, ...recno2List],
    );

    for (const row of rows) {
      const recno2 = Number(row.recno2);
      const accessMethod = (row.access_meth ?? '').trim();
      const indicator = (row.f_indicator ?? '').trim();
      const isPublic = indicator.endsWith('2');

      if (!isAuthenticated && !isPublic && accessMethod !== 'l-ftp') {
        continue;
      }

      const list = map.get(recno2) ?? [];
      if (accessMethod === 'l-ftp' && row.recno) {
        list.push({
          recno: Number(row.recno),
          type: 'file',
          label: (row.data ?? '').trim() || 'Завантажити документ',
          url: null,
          requiresAuth: true,
        });
      } else if (row.url && row.url.trim()) {
        const rawUrl = row.url.trim();
        if (/^https?:\/\//i.test(rawUrl)) {
          list.push({
            recno: Number(row.recno ?? 0),
            type: 'url',
            label: (row.data ?? '').trim() || rawUrl,
            url: rawUrl,
            requiresAuth: false,
          });
        }
      }

      if (list.length > 0) {
        map.set(recno2, list);
      }
    }

    return map;
  }

  private buildOrderByClause(
    sortBy?: CatalogSortField,
    sortOrder: CatalogSortOrder = 'asc',
  ): string {
    if (!sortBy) {
      return 'ORDER BY a.RECNO_2 DESC';
    }
    const expr = SORT_SQL_MAP[sortBy] ?? 'a.HEADING';
    const dir = sortOrder === 'desc' ? 'DESC' : 'ASC';
    return `ORDER BY ${expr} ${dir}, a.RECNO_2 DESC`;
  }

  private async recordSearchStatistic(
    user: JwtPayload | undefined,
    recno2: number | null = null,
  ): Promise<void> {
    const config = this.unilibClient.getConfig();
    if (!config?.writeStats) return;

    try {
      await this.unilibClient.executeTransaction(async (tx) => {
        await tx.queryAsync(
          `SELECT RECNO FROM STATISTIC_ACCUM(?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            null,
            null,
            user ? user.userId : null,
            '<electron>',
            null,
            1,
            recno2 === null ? 'i' : 'a',
            recno2,
            null,
          ],
        );
      });
    } catch (error) {
      this.logger.warn(
        `Skipped STATISTIC_ACCUM write: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async search(
    dto: CatalogSearchDto,
    user?: JwtPayload,
  ): Promise<CatalogSearchResult> {
    const hasFieldValues = Object.values(dto.fields ?? {}).some(
      (v) => typeof v === 'string' && v.trim() !== '',
    );
    const hasFilter =
      (dto.resourceType && dto.resourceType !== 'all') ||
      Boolean(dto.onlyElectronic) ||
      hasFieldValues;

    if (!hasFilter) {
      throw new BadRequestException(
        'Заповніть хоча б одне поле пошуку або оберіть фільтр.',
      );
    }

    const page = dto.page ?? 1;
    const limit = dto.limit ?? 30;
    const skip = (page - 1) * limit;

    const compiled = await this.unfService.compileSearchQuery({
      resourceType: dto.resourceType ?? 'all',
      onlyElectronic: Boolean(dto.onlyElectronic),
      fields: dto.fields ?? {},
    });

    const countRow = await this.unilibClient.queryOne<CountRow>(
      `SELECT COUNT(1) AS TOTAL FROM DESCRIP_2 a WHERE ${compiled.whereSql}`,
      compiled.params,
    );

    const total = Number(countRow?.total ?? 0);
    if (total === 0) {
      void this.recordSearchStatistic(user, null);
      return {
        items: [],
        meta: {
          total: 0,
          page,
          limit,
          totalPages: 0,
        },
      };
    }

    const orderBy = this.buildOrderByClause(dto.sortBy, dto.sortOrder);
    const rows = await this.unilibClient.query<DescripRow>(
      `SELECT FIRST ? SKIP ?
         a.RECNO_2, a.ROOTID, a.STATUS, a.PRESS_MARKS, a.AUTHOR,
         a.HEADING, a.REST_INFO, a.PUBLIC_YEAR, a.VOLUMES, a.IMG
       FROM DESCRIP_2 a
       WHERE ${compiled.whereSql}
       ${orderBy}`,
      [limit, skip, ...compiled.params],
    );

    const recno2List = rows.map((r) => Number(r.recno_2));
    const elMap = await this.loadElectronicResourcesMap(
      recno2List,
      Boolean(user),
    );

    const items = rows.map((row) =>
      this.formatBibliographicRecord(row, elMap.get(Number(row.recno_2)) ?? []),
    );

    void this.recordSearchStatistic(user, null);

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getRecordById(
    recno2: number,
    user?: JwtPayload,
  ): Promise<CatalogRecordDetail> {
    const row = await this.unilibClient.queryOne<DescripRow>(
      `SELECT RECNO_2, ROOTID, STATUS, PRESS_MARKS, AUTHOR,
              HEADING, REST_INFO, PUBLIC_YEAR, VOLUMES, IMG
       FROM DESCRIP_2
       WHERE RECNO_2 = ? AND STATUS NOT STARTING 'd'`,
      [recno2],
    );

    if (!row) {
      throw new NotFoundException('Запис у каталозі не знайдено.');
    }

    const elMap = await this.loadElectronicResourcesMap(
      [recno2],
      Boolean(user),
    );
    const base = this.formatBibliographicRecord(row, elMap.get(recno2) ?? []);

    const holdings: CatalogHoldingItem[] = [];
    const status = base.status;
    if (status.length >= 4 && ['0', '3'].includes(status[3])) {
      const rawHoldings = await this.unilibClient.query<HoldingRow>(
        `SELECT a.INVNUM, a.SIGLA, COALESCE(o.TXT, o.TXTA) AS DEP,
                b.M_SIGLA, b.UDATE, COUNT(0) AS CNT
         FROM ASERVICE_13 b
         RIGHT OUTER JOIN ORG_TREE_41 o
         RIGHT OUTER JOIN LOCATIONS_23 a ON (o.RECNO_41 = a.RECNO41)
           ON (b.RDATE IS NULL AND b.BID = a.RECNO_23)
         WHERE a.LS NOT LIKE '%d%' AND a.LS NOT LIKE '%s%' AND a.RECNO2 = ?
         GROUP BY 1, 2, 3, 4, 5`,
        [recno2],
      );

      for (const h of rawHoldings) {
        const decodedInv = await this.unfService.invnumByCode(h.invnum);
        const dueDate =
          h.udate instanceof Date
            ? h.udate.toISOString()
            : typeof h.udate === 'string' && h.udate.trim()
              ? h.udate.trim()
              : null;
        holdings.push({
          invnum: decodedInv,
          department: (h.dep ?? '').trim() || 'Основний фонд',
          sigla: h.sigla?.trim() || null,
          movingSigla: h.m_sigla?.trim() || null,
          count: Number(h.cnt ?? 1),
          onShelf: h.udate === null || h.udate === undefined,
          dueDate,
        });
      }
    }

    return {
      ...base,
      isbnIssn: [],
      udc: [],
      bbk: [],
      subjects: [],
      publishers: [],
      holdings,
    };
  }

  async getRecordsByIds(
    ids: number[],
    user?: JwtPayload,
  ): Promise<CatalogRecordItem[]> {
    const uniqueIds = Array.from(new Set(ids)).slice(0, 100);
    if (uniqueIds.length === 0) return [];

    const placeholders = uniqueIds.map(() => '?').join(', ');
    const rows = await this.unilibClient.query<DescripRow>(
      `SELECT RECNO_2, ROOTID, STATUS, PRESS_MARKS, AUTHOR,
              HEADING, REST_INFO, PUBLIC_YEAR, VOLUMES, IMG
       FROM DESCRIP_2
       WHERE RECNO_2 IN (${placeholders}) AND STATUS NOT STARTING 'd'`,
      uniqueIds,
    );

    const elMap = await this.loadElectronicResourcesMap(
      rows.map((r) => Number(r.recno_2)),
      Boolean(user),
    );

    const byId = new Map(
      rows.map((row) => [
        Number(row.recno_2),
        this.formatBibliographicRecord(
          row,
          elMap.get(Number(row.recno_2)) ?? [],
        ),
      ]),
    );

    return uniqueIds
      .map((id) => byId.get(id))
      .filter((item): item is CatalogRecordItem => item !== undefined);
  }

  async exportRecords(ids: number[], user?: JwtPayload): Promise<Buffer> {
    const records = await this.getRecordsByIds(ids, user);
    if (records.length === 0) {
      throw new NotFoundException('Не знайдено записів для експорту.');
    }

    const rowsHtml = records
      .map((item, idx) => {
        const shelf = [item.pressMarksTop, item.pressMarksRest]
          .filter(Boolean)
          .join(' / ');
        const author = item.author
          ? `<strong>${escapeHtml(item.author)}</strong><br/>`
          : '';
        return `<tr>
          <td style="vertical-align:top;padding:6px;border:1px solid #ccc;">${idx + 1}</td>
          <td style="vertical-align:top;padding:6px;border:1px solid #ccc;width:22%;">${escapeHtml(shelf)}</td>
          <td style="vertical-align:top;padding:6px;border:1px solid #ccc;">${author}${escapeHtml(item.description)}</td>
        </tr>`;
      })
      .join('\n');

    const html = `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="UTF-8" />
<title>Список відібраних видань — ЛОУНБ</title>
</head>
<body style="font-family: 'Times New Roman', serif; font-size: 12pt;">
  <h2 style="text-align:center;">Список відібраних видань (Електронний каталог ЛОУНБ)</h2>
  <table style="width:100%;border-collapse:collapse;">
    <thead>
      <tr>
        <th style="padding:6px;border:1px solid #ccc;">№</th>
        <th style="padding:6px;border:1px solid #ccc;">Шифр</th>
        <th style="padding:6px;border:1px solid #ccc;">Бібліографічний опис</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
</body>
</html>`;

    return Buffer.from(html, 'utf8');
  }

  async downloadFile(
    recno: number,
    user: JwtPayload,
  ): Promise<DownloadableFileResult> {
    const file = await this.filesService.downloadElectronicFile(recno);
    void this.recordSearchStatistic(user, file.recno2);
    return file;
  }

  async getStatus(): Promise<CatalogStatusResponse> {
    const config = this.unilibClient.getConfig();
    if (!config) {
      return {
        configured: false,
        connected: false,
        latencyMs: null,
        error: 'UNILIB_DSN не налаштовано.',
        totals: null,
        cachedFieldsCount: this.unfService.getCachedFieldsCount(),
        writeStatsEnabled: false,
      };
    }

    const ping = await this.unilibClient.ping();
    if (!ping.ok) {
      return {
        configured: true,
        connected: false,
        latencyMs: ping.latencyMs,
        error: ping.error,
        totals: null,
        cachedFieldsCount: this.unfService.getCachedFieldsCount(),
        writeStatsEnabled: config.writeStats,
      };
    }

    let totals: CatalogStatusResponse['totals'] = null;
    try {
      const row = await this.unilibClient.queryOne<TotalsRow>(
        `SELECT
           COUNT(IIF((SUBSTRING(a.STATUS FROM 3 FOR 1) = 'm') AND (SUBSTRING(a.STATUS FROM 4 FOR 1) IN ('0', '3')), 1, NULL)) AS PHYSICAL,
           COUNT(IIF((SUBSTRING(a.STATUS FROM 3 FOR 1) = 'a'), 1, NULL)) AS ANALYTICAL,
           COUNT(1) AS TOTAL
         FROM DESCRIP_2 a
         WHERE a.STATUS NOT STARTING 'd'`,
      );
      if (row) {
        totals = {
          physical: Number(row.physical ?? 0),
          analytical: Number(row.analytical ?? 0),
          total: Number(row.total ?? 0),
        };
      }
    } catch (error) {
      this.logger.warn(
        `Failed to fetch DESCRIP_2 totals: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    return {
      configured: true,
      connected: true,
      latencyMs: ping.latencyMs,
      totals,
      cachedFieldsCount: this.unfService.getCachedFieldsCount(),
      writeStatsEnabled: config.writeStats,
    };
  }
}
