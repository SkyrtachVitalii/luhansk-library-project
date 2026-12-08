import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';

export interface CloudinaryAdminResource {
  public_id: string;
  secure_url: string;
  resource_type: string;
  format?: string;
  bytes?: number;
  width?: number;
  height?: number;
  asset_folder?: string;
  created_at?: string;
}

interface CloudinaryResourcesApiResponse {
  resources: CloudinaryAdminResource[];
  next_cursor?: string;
}

interface CloudinaryDestroyResponse {
  result?: string;
}

const isProductionEnv = (): boolean =>
  process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

@Injectable()
export class UploadService {
  constructor() {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
  }

  private ensureConfigured(): void {
    if (!isProductionEnv()) {
      return;
    }

    const hasCredentials =
      Boolean(process.env.CLOUDINARY_CLOUD_NAME?.trim()) &&
      Boolean(process.env.CLOUDINARY_API_KEY?.trim()) &&
      Boolean(process.env.CLOUDINARY_API_SECRET?.trim());

    if (!hasCredentials) {
      throw new InternalServerErrorException(
        'Cloudinary credentials are not configured in production / Vercel environment',
      );
    }
  }

  async uploadFile(
    file: Express.Multer.File,
    folder: string = 'luhansk_library_images',
  ): Promise<UploadApiResponse> {
    if (!file) {
      throw new BadRequestException('Файл не знайдено');
    }

    this.ensureConfigured();

    // Безкоштовний план Cloudinary блокує доставку PDF/документів як `image`,
    // тому не-зображення завантажуємо як `raw` (узгоджено з міграцією в seed.ts).
    const resourceType: 'raw' | 'auto' = file.mimetype.startsWith('image/')
      ? 'auto'
      : 'raw';

    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          { folder, resource_type: resourceType },
          (error, result) => {
            if (error) {
              return reject(
                new Error(error.message || 'Cloudinary upload error'),
              );
            }
            if (!result) {
              return reject(new Error('Cloudinary returned empty result'));
            }
            resolve(result);
          },
        )
        .end(file.buffer);
    });
  }

  async deleteFile(
    publicId: string,
    resourceType: 'image' | 'raw',
  ): Promise<void> {
    this.ensureConfigured();

    const response = (await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
      invalidate: true,
    })) as CloudinaryDestroyResponse;

    if (
      response &&
      response.result &&
      response.result !== 'ok' &&
      response.result !== 'not found'
    ) {
      throw new Error(`Cloudinary destroy failed: ${response.result}`);
    }
  }

  async listResources(
    resourceType: 'image' | 'raw',
    options?: { prefix?: string; nextCursor?: string; maxResults?: number },
  ): Promise<CloudinaryResourcesApiResponse> {
    this.ensureConfigured();

    const response = (await cloudinary.api.resources({
      type: 'upload',
      resource_type: resourceType,
      max_results: options?.maxResults ?? 100,
      ...(options?.nextCursor ? { next_cursor: options.nextCursor } : {}),
      ...(options?.prefix ? { prefix: options.prefix } : {}),
    })) as CloudinaryResourcesApiResponse;

    return {
      resources: Array.isArray(response?.resources) ? response.resources : [],
      next_cursor: response?.next_cursor,
    };
  }
}
