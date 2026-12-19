import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiParam, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  createS3ConfigRequestSchema,
  s3ConfigResponseSchema,
  updateS3ConfigRequestSchema,
  type CreateS3ConfigRequest,
  type S3ConfigResponse,
  type UpdateS3ConfigRequest,
} from 'api-interfaces';
import { requireUser } from '../../common/require-user';
import { AuthGuard } from '../auth/auth.guard';
import { S3ConfigService } from './s3-config.service';

@ApiTags('s3-configs')
@Controller('s3-configs')
@UseGuards(AuthGuard)
export class S3ConfigController {
  constructor(private readonly configs: S3ConfigService) {}

  @Get()
  @ApiOkResponse({ standardSchema: s3ConfigResponseSchema.array() })
  list(@Req() req: Request): Promise<S3ConfigResponse[]> {
    return this.configs.list(requireUser(req));
  }

  @Get(':id')
  @ApiParam({ name: 'id' })
  @ApiOkResponse({ standardSchema: s3ConfigResponseSchema })
  get(@Req() req: Request, @Param('id') id: string): Promise<S3ConfigResponse> {
    return this.configs.get(requireUser(req), id);
  }

  @Post()
  @ApiCreatedResponse({ standardSchema: s3ConfigResponseSchema })
  create(
    @Req() req: Request,
    @Body({ schema: createS3ConfigRequestSchema }) body: CreateS3ConfigRequest,
  ): Promise<S3ConfigResponse> {
    return this.configs.create(requireUser(req), body);
  }

  @Put(':id')
  @ApiParam({ name: 'id' })
  @ApiOkResponse({ standardSchema: s3ConfigResponseSchema })
  update(
    @Req() req: Request,
    @Param('id') id: string,
    @Body({ schema: updateS3ConfigRequestSchema }) body: UpdateS3ConfigRequest,
  ): Promise<S3ConfigResponse> {
    return this.configs.update(requireUser(req), id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'id' })
  remove(@Req() req: Request, @Param('id') id: string): Promise<void> {
    return this.configs.remove(requireUser(req), id);
  }
}
