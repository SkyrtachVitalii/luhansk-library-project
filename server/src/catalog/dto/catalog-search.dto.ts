import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  Max,
  Min,
} from 'class-validator';
import type {
  CatalogResourceType,
  CatalogSortField,
  CatalogSortOrder,
} from '../catalog.types';

const RESOURCE_TYPES: readonly CatalogResourceType[] = [
  'all',
  'books',
  'articles',
  'periodicals',
  'dissertations',
  'other',
];

const SORT_FIELDS: readonly CatalogSortField[] = [
  'press_marks',
  'author',
  'heading',
  'public_year',
  'volumes',
];

const SORT_ORDERS: readonly CatalogSortOrder[] = ['asc', 'desc'];

export class CatalogSearchDto {
  @ApiPropertyOptional({ enum: RESOURCE_TYPES, default: 'all' })
  @IsOptional()
  @IsIn(RESOURCE_TYPES)
  resourceType?: CatalogResourceType = 'all';

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  onlyElectronic?: boolean = false;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'string' },
    example: { '202': 'андр*', '203': '*історія*' },
  })
  @IsOptional()
  @IsObject()
  fields?: Record<string, string>;

  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 1000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  page?: number = 1;

  @ApiPropertyOptional({ default: 30, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 30;

  @ApiPropertyOptional({ enum: SORT_FIELDS })
  @IsOptional()
  @IsIn(SORT_FIELDS)
  sortBy?: CatalogSortField;

  @ApiPropertyOptional({ enum: SORT_ORDERS, default: 'asc' })
  @IsOptional()
  @IsIn(SORT_ORDERS)
  sortOrder?: CatalogSortOrder = 'asc';
}
