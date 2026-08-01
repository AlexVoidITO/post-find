import { Controller, Get, Inject, Logger } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('health')
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(@Inject(CACHE_MANAGER) private cacheManager: Cache) {}

  @Get()
  @ApiOperation({ summary: 'Check the health of the application' })
  @ApiResponse({ status: 200, description: 'Application is healthy' })
  async getHealth(): Promise<{ status: string; timestamp: string; services?: { redis: string } }> {
    let redisStatus = 'ok';
    try {
      await this.cacheManager.get('__health_check__');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(`Redis health check failed: ${errorMessage}`);
      redisStatus = 'error';
    }

    const status = redisStatus === 'ok' ? 'ok' : 'degraded';
    return {
      status,
      timestamp: new Date().toISOString(),
      services: {
        redis: redisStatus,
      },
    };
  }
}