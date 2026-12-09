import { NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import type { Response } from 'express';
import { CatalogController } from './catalog.controller';
import type { CatalogService } from './catalog.service';

describe('CatalogController', () => {
  let controller: CatalogController;
  let mockService: {
    getConfig: jest.Mock;
    search: jest.Mock;
    getRecordById: jest.Mock;
    getRecordsByIds: jest.Mock;
    exportRecords: jest.Mock;
    downloadFile: jest.Mock;
    getStatus: jest.Mock;
    clearCache: jest.Mock;
  };

  beforeEach(() => {
    mockService = {
      getConfig: jest.fn(),
      search: jest.fn(),
      getRecordById: jest.fn(),
      getRecordsByIds: jest.fn(),
      exportRecords: jest.fn(),
      downloadFile: jest.fn(),
      getStatus: jest.fn(),
      clearCache: jest.fn(),
    };

    controller = new CatalogController(
      mockService as unknown as CatalogService,
    );
  });

  it('delegates config and search requests to CatalogService', async () => {
    mockService.getConfig.mockResolvedValue({ connected: false });
    await expect(controller.getConfig()).resolves.toEqual({ connected: false });

    const dto = { fields: { '203': 'Кобзар' } };
    mockService.search.mockResolvedValue({ items: [], meta: { total: 0 } });
    await controller.search(dto, { userId: 1, role: Role.user });
    expect(mockService.search).toHaveBeenCalledWith(dto, {
      userId: 1,
      role: Role.user,
    });
  });

  it('propagates HttpException (NotFoundException) without wrapping', async () => {
    mockService.getRecordById.mockRejectedValue(
      new NotFoundException('Запис у каталозі не знайдено.'),
    );

    await expect(controller.getRecordById(404)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('sets safe attachment headers when downloading a file', async () => {
    const setHeader = jest.fn();
    const send = jest.fn();
    const res = {
      setHeader,
      send,
    } as unknown as Response;

    mockService.downloadFile.mockResolvedValue({
      buffer: Buffer.from('%PDF'),
      filename: 'документ.pdf',
      mimeType: 'application/pdf',
      recno2: 12,
    });

    await controller.downloadFile(77, { userId: 3, role: Role.user }, res);

    expect(setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf');
    expect(setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
    expect(send).toHaveBeenCalledWith(Buffer.from('%PDF'));
  });
});
