import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';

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

    // Безкоштовний план Cloudinary блокує доставку PDF як `image`, тому PDF
    // завантажуємо як `raw` (узгоджено з архівною міграцією у prisma/seed.ts).
    const resourceType: 'raw' | 'auto' =
      file.mimetype === 'application/pdf' ? 'raw' : 'auto';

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
}
