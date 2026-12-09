import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { UnilibClientService } from './unilib-client.service';
import { UnilibFilesService } from './unilib-files.service';
import { UnilibUnfService } from './unilib-unf.service';

@Module({
  imports: [AuthModule],
  controllers: [CatalogController],
  providers: [
    UnilibClientService,
    UnilibUnfService,
    UnilibFilesService,
    CatalogService,
  ],
  exports: [CatalogService, UnilibClientService],
})
export class CatalogModule {}
