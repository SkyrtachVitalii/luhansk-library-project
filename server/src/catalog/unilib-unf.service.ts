import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { UnilibClientService } from './unilib-client.service';
import type {
  CatalogOptionRow,
  CatalogResourceType,
  CompiledUnfQuery,
  UnfFieldMeta,
  UnfRootEntry,
} from './catalog.types';

const SAFE_IDENTIFIER_RE = /^[A-Z0-9_]+$/i;
const CACHE_TTL_MS = 15 * 60 * 1000;

interface InvTypeRow extends Record<string, unknown> {
  recno_52: number;
  prefix: string | null;
  itype: string | null;
}

interface UnfRow extends Record<string, unknown> {
  rm_index: string;
  rm_field: string | null;
  table_name: string;
  field_name: string;
  field_type: string;
  field_num: number | null;
  bg: string | null;
  ed: string | null;
  rep: string | null;
}

interface OptionsRow extends Record<string, unknown> {
  recno: number;
  title: string | null;
  memo: string | Buffer | null;
}

export function assertSafeSqlIdentifier(name: string): string {
  const trimmed = name.trim();
  if (!SAFE_IDENTIFIER_RE.test(trimmed)) {
    throw new BadRequestException(
      `Неприпустимий ідентифікатор таблиці або поля UniLib: "${trimmed}".`,
    );
  }
  return trimmed.toUpperCase();
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Buffer.isBuffer(value)) return value.toString('utf8');
  if (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  ) {
    return String(value);
  }
  return '';
}

@Injectable()
export class UnilibUnfService {
  private readonly logger = new Logger(UnilibUnfService.name);

  private unfCache: {
    expiresAt: number;
    entries: Map<string, UnfRootEntry>;
  } | null = null;

  private optionsCache: {
    expiresAt: number;
    rows: CatalogOptionRow[];
  } | null = null;

  private invTypesCache: {
    expiresAt: number;
    rows: Array<{ recno52: number; prefix: string | null; itype: string }>;
  } | null = null;

  constructor(private readonly unilibClient: UnilibClientService) {}

  clearCache(): void {
    this.unfCache = null;
    this.optionsCache = null;
    this.invTypesCache = null;
  }

  getCachedFieldsCount(): number {
    return this.optionsCache?.rows.length ?? 0;
  }

  async getSearchOptions(): Promise<CatalogOptionRow[]> {
    const now = Date.now();
    if (this.optionsCache && this.optionsCache.expiresAt > now) {
      return this.optionsCache.rows;
    }

    const rows = await this.unilibClient.query<OptionsRow>(
      `SELECT RECNO, TITLE, MEMO
       FROM OPTIONS
       WHERE CURRENTIN = 1 AND RECNO BETWEEN 200 AND 299
       ORDER BY RECNO`,
    );

    const parsed: CatalogOptionRow[] = rows.map((row) => ({
      recno: Number(row.recno),
      title: asString(row.title).trim(),
      memo: asString(row.memo).trim(),
    }));

    this.optionsCache = {
      expiresAt: now + CACHE_TTL_MS,
      rows: parsed,
    };

    return parsed;
  }

  async getUnfMap(): Promise<Map<string, UnfRootEntry>> {
    const now = Date.now();
    if (this.unfCache && this.unfCache.expiresAt > now) {
      return this.unfCache.entries;
    }

    const rows = await this.unilibClient.query<UnfRow>(
      `SELECT RM_INDEX, RM_FIELD, TABLE_NAME, FIELD_NAME, FIELD_TYPE, FIELD_NUM, BG, ED, REP
       FROM UNF_1
       WHERE VIRTUAL = 0`,
    );

    const entries = new Map<string, UnfRootEntry>();

    // Віртуальне поле 009 -> DESCRIP_2.STATUS (порт unf.php:166-172)
    entries.set('009', {
      root: {
        rmIndex: '009',
        rmField: null,
        tableName: 'DESCRIP_2',
        fieldName: 'STATUS',
        fieldType: 'STR50',
        fieldNum: 2,
        bg: null,
        ed: null,
        rep: null,
        rsys: false,
      },
      subfields: new Map(),
    });

    for (const row of rows) {
      const rmIndex = asString(row.rm_index).trim();
      if (!rmIndex) continue;

      const rmFieldRaw =
        row.rm_field === null || row.rm_field === undefined
          ? null
          : asString(row.rm_field).trim();
      const fieldName = asString(row.field_name).trim();
      const tableName = asString(row.table_name).trim();
      const fieldType = asString(row.field_type).trim();

      const meta: UnfFieldMeta = {
        rmIndex,
        rmField: rmFieldRaw,
        tableName,
        fieldName,
        fieldType,
        fieldNum: row.field_num != null ? Number(row.field_num) : null,
        bg: row.bg != null ? asString(row.bg) : null,
        ed: row.ed != null ? asString(row.ed) : null,
        rep: row.rep != null ? asString(row.rep) : null,
        rsys: fieldType.toUpperCase().startsWith('R_SYS_'),
      };

      if (rmFieldRaw === null || rmFieldRaw === '') {
        meta.rmField = null;
        const idMatch = /_(\d+)_/.exec(fieldName);
        if (idMatch) {
          meta.id = idMatch[1];
          meta.subtable = fieldName.slice(idMatch.index + idMatch[0].length);
        } else {
          meta.subtable = fieldName.slice(4);
        }

        const existing = entries.get(rmIndex);
        if (existing) {
          existing.root = meta;
        } else {
          entries.set(rmIndex, { root: meta, subfields: new Map() });
        }
      }
    }

    for (const row of rows) {
      const rmIndex = asString(row.rm_index).trim();
      const rmFieldRaw =
        row.rm_field === null || row.rm_field === undefined
          ? null
          : asString(row.rm_field).trim();
      if (!rmIndex || !rmFieldRaw) continue;

      const parent = entries.get(rmIndex);
      if (!parent) continue;

      const fieldType = asString(row.field_type).trim();
      parent.subfields.set(rmFieldRaw, {
        rmIndex,
        rmField: rmFieldRaw,
        tableName: asString(row.table_name).trim(),
        fieldName: asString(row.field_name).trim(),
        fieldType,
        fieldNum: row.field_num != null ? Number(row.field_num) : null,
        bg: row.bg != null ? asString(row.bg) : null,
        ed: row.ed != null ? asString(row.ed) : null,
        rep: row.rep != null ? asString(row.rep) : null,
        rsys: fieldType.toUpperCase().startsWith('R_SYS_'),
      });
    }

    this.unfCache = {
      expiresAt: now + CACHE_TTL_MS,
      entries,
    };

    return entries;
  }

  async getUnfField(
    rmIndex: string,
    rmField: string | null,
  ): Promise<{ root: UnfFieldMeta; target: UnfFieldMeta } | null> {
    const map = await this.getUnfMap();
    const entry = map.get(rmIndex);
    if (!entry) return null;

    if (!rmField) {
      return { root: entry.root, target: entry.root };
    }

    const sub = entry.subfields.get(rmField);
    if (!sub) return null;

    return { root: entry.root, target: sub };
  }

  private async getInvTypes(): Promise<
    Array<{ recno52: number; prefix: string | null; itype: string }>
  > {
    const now = Date.now();
    if (this.invTypesCache && this.invTypesCache.expiresAt > now) {
      return this.invTypesCache.rows;
    }

    const rows = await this.unilibClient.query<InvTypeRow>(
      `SELECT RECNO_52, PREFIX, ITYPE FROM INVTYPES_52`,
    );

    const parsed = rows.map((r) => ({
      recno52: Number(r.recno_52),
      prefix: r.prefix != null ? asString(r.prefix).trim() : null,
      itype: r.itype != null ? asString(r.itype).trim() : '',
    }));

    this.invTypesCache = {
      expiresAt: now + CACHE_TTL_MS,
      rows: parsed,
    };

    return parsed;
  }

  async codeByInvnum(invRaw: string): Promise<string | null> {
    const invTrimmed = invRaw.trim();
    if (!invTrimmed) return null;

    let idx = 0;
    while (idx < invTrimmed.length && !/^\d$/.test(invTrimmed[idx])) {
      idx += 1;
    }

    const prefix = invTrimmed.slice(0, idx) || null;
    let numPart = invTrimmed.slice(idx);

    const slashIndex = numPart.indexOf('/');
    if (slashIndex !== -1) {
      numPart =
        numPart.slice(0, slashIndex) +
        numPart.slice(slashIndex + 1).padStart(3, '0');
    }

    if (!/^\d+$/.test(numPart)) {
      return null;
    }

    const invTypes = await this.getInvTypes();
    const match = invTypes.find((item) => {
      const itemPrefix = item.prefix || null;
      const prefixMatches =
        (itemPrefix === null && prefix === null) ||
        (itemPrefix !== null &&
          prefix !== null &&
          itemPrefix.toUpperCase() === prefix.toUpperCase());
      if (!prefixMatches) return false;
      if (slashIndex !== -1) {
        return /^.{2}s/i.test(item.itype);
      }
      return true;
    });

    if (!match) {
      return null;
    }

    return `${match.recno52}${numPart.padStart(10, '0')}`;
  }

  async invnumByCode(codeInput: string | number | null): Promise<string> {
    if (codeInput === null || codeInput === undefined) return '';
    const code = String(Math.round(Number(codeInput)));
    if (code.length < 11 || !/^\d+$/.test(code)) {
      return String(codeInput);
    }

    const recno52 = Number.parseInt(code.slice(0, code.length - 10), 10);
    const num = code.slice(code.length - 10).replace(/^0+/, '') || '0';

    const invTypes = await this.getInvTypes();
    const match = invTypes.find((item) => item.recno52 === recno52);
    if (!match) {
      return code;
    }

    return `${match.prefix ?? ''}${num}`;
  }

  /**
   * Повторює логіку `searchHolder::prepareValue`:
   * якщо користувач не вводив `*` або `_`, кожне слово загортається в `*СЛОВО*`.
   */
  prepareSearchValue(rawValue: string, templateMemo: string): string {
    const normalized = rawValue.trim().toLocaleUpperCase('uk-UA');
    if (!normalized) return '';

    if (
      !normalized.includes('*') &&
      !normalized.includes('_') &&
      !templateMemo.includes('899')
    ) {
      const collapsed = normalized.replace(/\s+/g, '* *');
      return `*${collapsed}*`;
    }

    return normalized;
  }

  private resolveOperatorAndData(
    explicitOp: string,
    rawData: string,
  ): { op: '=' | 'LIKE' | 'STARTING'; param: string } {
    const trimmedOp = explicitOp.trim().toLowerCase();
    if (trimmedOp === 'like' || trimmedOp === 'starting' || trimmedOp === '=') {
      const normalizedOp =
        trimmedOp === 'like'
          ? 'LIKE'
          : trimmedOp === 'starting'
            ? 'STARTING'
            : '=';
      return {
        op: normalizedOp,
        param: normalizedOp === 'LIKE' ? rawData.replace(/\*/g, '%') : rawData,
      };
    }

    const hasWildcardOtherThanTrailing =
      rawData.includes('_') ||
      (rawData.includes('*') && rawData.indexOf('*') !== rawData.length - 1);

    if (hasWildcardOtherThanTrailing) {
      return {
        op: 'LIKE',
        param: rawData.replace(/\*/g, '%'),
      };
    }

    if (rawData.endsWith('*') && rawData.indexOf('*') === rawData.length - 1) {
      return {
        op: 'STARTING',
        param: rawData.slice(0, -1),
      };
    }

    return { op: '=', param: rawData };
  }

  private async compileConditionToken(
    fieldCode: string,
    explicitOp: string,
    rawData: string,
  ): Promise<{ sql: string; params: unknown[] } | null> {
    const rmIndex = fieldCode.slice(0, 3);
    const rmField = fieldCode.length > 3 ? fieldCode.slice(3) : null;

    const resolved = await this.getUnfField(rmIndex, rmField);
    if (!resolved) {
      this.logger.warn(`UNF field ${fieldCode} not found in UNF_1`);
      return null;
    }

    const { root, target } = resolved;
    const idClause =
      rmField !== null && root.id && /^\d+$/.test(root.id)
        ? ` AND ID = ${root.id}`
        : '';

    const normalizedOp = explicitOp.trim().toLowerCase();
    if (normalizedOp === 'is not null' || normalizedOp === 'is null') {
      const nullCheck =
        normalizedOp === 'is not null' ? 'IS NOT NULL' : 'IS NULL';
      if (target.rmField === null) {
        const fieldName = assertSafeSqlIdentifier(target.fieldName);
        return { sql: `a.${fieldName} ${nullCheck}`, params: [] };
      }
      const tableName = assertSafeSqlIdentifier(target.tableName);
      const fieldName = assertSafeSqlIdentifier(target.fieldName);
      if (normalizedOp === 'is not null') {
        return {
          sql: `EXISTS (SELECT NULL FROM ${tableName} WHERE ${fieldName} IS NOT NULL${idClause} AND RECNO2 = a.RECNO_2)`,
          params: [],
        };
      }
      return {
        sql: `NOT EXISTS (SELECT NULL FROM ${tableName} WHERE ${fieldName} IS NOT NULL${idClause} AND RECNO2 = a.RECNO_2)`,
        params: [],
      };
    }

    const { op, param } = this.resolveOperatorAndData(explicitOp, rawData);

    // Окрема логіка для 899p (інвентарний номер)
    if (target.rmIndex === '899' && target.rmField === 'p') {
      const encodedInv = await this.codeByInvnum(param);
      if (!encodedInv) {
        return { sql: '1 = 0', params: [] };
      }
      const tableName = assertSafeSqlIdentifier(target.tableName);
      const fieldName = assertSafeSqlIdentifier(target.fieldName);
      return {
        sql: `EXISTS (SELECT NULL FROM ${tableName} WHERE LS NOT LIKE '%s%' AND LS NOT LIKE '%d%' AND (LS STARTING 'n' OR LS STARTING 'o') AND ${fieldName} ${op} ?${idClause} AND RECNO2 = a.RECNO_2)`,
        params: [encodedInv],
      };
    }

    if (target.rmField === null) {
      const fieldName = assertSafeSqlIdentifier(target.fieldName);
      if (param === '') {
        return { sql: `a.${fieldName} IS NULL`, params: [] };
      }
      return {
        sql: `UPPER(CAST(a.${fieldName} AS STRHUGE4096)) ${op} UPPER(CAST(? AS STRHUGE4096))`,
        params: [param],
      };
    }

    if (target.rsys) {
      const tableNumMatch = /_(\d+)/.exec(target.tableName);
      if (!tableNumMatch) {
        return null;
      }
      const rsysTable = assertSafeSqlIdentifier(target.fieldType);
      const fieldNum = Number(target.fieldNum);
      if (!Number.isInteger(fieldNum)) {
        return null;
      }
      if (param === '') {
        return {
          sql: `EXISTS (SELECT NULL FROM ${rsysTable} x WHERE x.DATA IS NULL AND x.LFIELD = ? AND x.LTABLE = ? AND x.RECNO2 = a.RECNO_2)`,
          params: [fieldNum, Number(tableNumMatch[1])],
        };
      }
      return {
        sql: `EXISTS (SELECT NULL FROM ${rsysTable} x WHERE UPPER(CAST(x.DATA AS STRHUGE4096)) ${op} UPPER(CAST(? AS STRHUGE4096)) AND x.LFIELD = ? AND x.LTABLE = ? AND x.RECNO2 = a.RECNO_2)`,
        params: [param, fieldNum, Number(tableNumMatch[1])],
      };
    }

    const tableName = assertSafeSqlIdentifier(target.tableName);
    const fieldName = assertSafeSqlIdentifier(target.fieldName);

    if (param === '') {
      return {
        sql: `EXISTS (SELECT NULL FROM ${tableName} WHERE ${fieldName} IS NULL${idClause} AND RECNO2 = a.RECNO_2)`,
        params: [],
      };
    }

    return {
      sql: `EXISTS (SELECT NULL FROM ${tableName} WHERE UPPER(CAST(${fieldName} AS STRHUGE4096)) ${op} UPPER(CAST(? AS STRHUGE4096))${idClause} AND RECNO2 = a.RECNO_2)`,
      params: [param],
    };
  }

  /**
   * Розбирає і компілює один UNF-шаблон з `OPTIONS.MEMO` (із заміненим `<data>` на параметр `?`).
   * Підтримує дужки, `and` / `or` та токени вигляду `[200a] like ?` або `[899b] = ?`.
   */
  async compileTemplate(
    templateMemo: string,
    rawValue: string,
  ): Promise<CompiledUnfQuery | null> {
    const preparedValue = this.prepareSearchValue(rawValue, templateMemo);
    if (!preparedValue) return null;

    const tokenRegex =
      /\(|\)|\b(?:and|or)\b|\[([A-Za-z0-9_]+)\]\s*(is\s+not\s+null|is\s+null|like|starting|=)?\s*(?:(['"])(.*?)\3)?/gi;

    const sqlParts: string[] = [];
    const params: unknown[] = [];

    let match: RegExpExecArray | null;
    while ((match = tokenRegex.exec(templateMemo)) !== null) {
      const full = match[0];
      if (full === '(' || full === ')') {
        sqlParts.push(full);
        continue;
      }

      const lower = full.toLowerCase();
      if (lower === 'and' || lower === 'or') {
        sqlParts.push(full.toUpperCase());
        continue;
      }

      const fieldCode = match[1];
      const explicitOp = match[2] ?? '';
      const literal = match[4] ?? '';
      const resolvedValue = literal.includes('<data>')
        ? literal.replace(/<data>/g, preparedValue)
        : literal || preparedValue;

      const compiled = await this.compileConditionToken(
        fieldCode,
        explicitOp,
        resolvedValue,
      );
      if (compiled) {
        sqlParts.push(`(${compiled.sql})`);
        params.push(...compiled.params);
      }
    }

    if (sqlParts.length === 0) {
      return null;
    }

    return {
      whereSql: `(${sqlParts.join(' ')})`,
      params,
    };
  }

  buildResourceTypeCondition(resourceType: CatalogResourceType): string | null {
    switch (resourceType) {
      case 'books':
        return "(SUBSTRING(a.STATUS FROM 3 FOR 1) = 'm' AND SUBSTRING(a.STATUS FROM 4 FOR 1) IN ('0', '3'))";
      case 'articles':
        return "(SUBSTRING(a.STATUS FROM 3 FOR 1) = 'a')";
      case 'periodicals':
        return "(SUBSTRING(a.STATUS FROM 3 FOR 1) = 's')";
      case 'dissertations':
        return "(SUBSTRING(a.STATUS FROM 3 FOR 1) = 'm' AND SUBSTRING(a.STATUS FROM 4 FOR 1) = '2')";
      case 'other':
        return "(SUBSTRING(a.STATUS FROM 3 FOR 1) NOT IN ('m', 'a', 's'))";
      case 'all':
      default:
        return null;
    }
  }

  async compileSearchQuery(params: {
    resourceType: CatalogResourceType;
    onlyElectronic: boolean;
    fields: Record<string, string>;
  }): Promise<CompiledUnfQuery> {
    const clauses: string[] = ["a.STATUS STARTING 'e'"];
    const sqlParams: unknown[] = [];

    const resourceClause = this.buildResourceTypeCondition(params.resourceType);
    if (resourceClause) {
      clauses.push(resourceClause);
    }

    if (params.onlyElectronic) {
      const electronicToken = await this.compileConditionToken(
        '856',
        'is not null',
        '',
      );
      if (electronicToken) {
        clauses.push(electronicToken.sql);
        sqlParams.push(...electronicToken.params);
      }
    }

    const entries = Object.entries(params.fields).filter(
      ([, v]) => typeof v === 'string' && v.trim() !== '',
    );

    if (entries.length > 0) {
      const options = await this.getSearchOptions();
      const optionByRecno = new Map(
        options.map((opt) => [String(opt.recno), opt]),
      );

      for (const [key, value] of entries) {
        const option = optionByRecno.get(key);
        if (!option || !option.memo) {
          throw new BadRequestException(
            `Невідоме або неактивне пошукове поле каталогу: "${key}".`,
          );
        }

        const compiled = await this.compileTemplate(option.memo, value);
        if (compiled) {
          clauses.push(compiled.whereSql);
          sqlParams.push(...compiled.params);
        }
      }
    }

    return {
      whereSql: clauses.join(' AND '),
      params: sqlParams,
    };
  }
}
