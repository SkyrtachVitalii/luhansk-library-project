import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CatalogFieldDefinitionDto {
  @ApiProperty()
  recno!: number;

  @ApiProperty()
  key!: string;

  @ApiProperty()
  semanticKey!: string;

  @ApiProperty()
  label!: string;

  @ApiProperty({ enum: ['text', 'select'] })
  type!: 'text' | 'select';

  @ApiProperty()
  wide!: boolean;

  @ApiPropertyOptional()
  placeholder?: string;
}

export class CatalogOptionDto {
  @ApiProperty()
  value!: string;

  @ApiProperty()
  label!: string;
}

export class CatalogConfigResponseDto {
  @ApiProperty()
  connected!: boolean;

  @ApiProperty({ type: [CatalogFieldDefinitionDto] })
  fields!: CatalogFieldDefinitionDto[];

  @ApiProperty({ type: [CatalogOptionDto] })
  storageLocations!: CatalogOptionDto[];

  @ApiProperty({ type: [CatalogOptionDto] })
  resourceTypes!: CatalogOptionDto[];

  @ApiProperty({ type: [CatalogOptionDto] })
  sortOptions!: CatalogOptionDto[];
}

export class CatalogElectronicResourceDto {
  @ApiProperty()
  recno!: number;

  @ApiProperty({ enum: ['file', 'url'] })
  type!: 'file' | 'url';

  @ApiProperty()
  label!: string;

  @ApiPropertyOptional({ nullable: true })
  url!: string | null;

  @ApiProperty()
  requiresAuth!: boolean;
}

export class CatalogRecordItemDto {
  @ApiProperty()
  recno2!: number;

  @ApiPropertyOptional({ nullable: true })
  rootId!: number | null;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  pressMarksTop!: string;

  @ApiProperty()
  pressMarksRest!: string;

  @ApiPropertyOptional({ nullable: true })
  author!: string | null;

  @ApiProperty()
  heading!: string;

  @ApiPropertyOptional({ nullable: true })
  restInfo!: string | null;

  @ApiPropertyOptional({ nullable: true })
  publicYear!: string | null;

  @ApiPropertyOptional({ nullable: true })
  volumes!: string | null;

  @ApiProperty()
  description!: string;

  @ApiPropertyOptional({ nullable: true })
  coverDataUrl!: string | null;

  @ApiProperty({ type: [CatalogElectronicResourceDto] })
  electronicResources!: CatalogElectronicResourceDto[];
}

export class CatalogSearchMetaDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  totalPages!: number;
}

export class CatalogSearchResultDto {
  @ApiProperty({ type: [CatalogRecordItemDto] })
  items!: CatalogRecordItemDto[];

  @ApiProperty({ type: CatalogSearchMetaDto })
  meta!: CatalogSearchMetaDto;
}

export class CatalogHoldingItemDto {
  @ApiProperty()
  invnum!: string;

  @ApiProperty()
  department!: string;

  @ApiPropertyOptional({ nullable: true })
  sigla!: string | null;

  @ApiPropertyOptional({ nullable: true })
  movingSigla!: string | null;

  @ApiProperty()
  count!: number;

  @ApiProperty()
  onShelf!: boolean;

  @ApiPropertyOptional({ nullable: true })
  dueDate!: string | null;
}

export class CatalogRecordDetailDto extends CatalogRecordItemDto {
  @ApiProperty({ type: [String] })
  isbnIssn!: string[];

  @ApiProperty({ type: [String] })
  udc!: string[];

  @ApiProperty({ type: [String] })
  bbk!: string[];

  @ApiProperty({ type: [String] })
  subjects!: string[];

  @ApiProperty({ type: [String] })
  publishers!: string[];

  @ApiProperty({ type: [CatalogHoldingItemDto] })
  holdings!: CatalogHoldingItemDto[];
}

export class CatalogTotalsDto {
  @ApiProperty()
  physical!: number;

  @ApiProperty()
  analytical!: number;

  @ApiProperty()
  total!: number;
}

export class CatalogStatusResponseDto {
  @ApiProperty()
  configured!: boolean;

  @ApiProperty()
  connected!: boolean;

  @ApiPropertyOptional({ nullable: true })
  latencyMs!: number | null;

  @ApiPropertyOptional()
  error?: string;

  @ApiPropertyOptional({ type: CatalogTotalsDto, nullable: true })
  totals!: CatalogTotalsDto | null;

  @ApiProperty()
  cachedFieldsCount!: number;

  @ApiProperty()
  writeStatsEnabled!: boolean;
}
