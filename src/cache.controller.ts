import { Controller, Delete, Query, HttpCode, HttpStatus, ForbiddenException, Logger } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiQuery } from '@nestjs/swagger';
import { SearchService } from './search_module/search.service';

@ApiTags('cache')
@Controller('cache')
export class CacheController {
  private readonly logger = new Logger(CacheController.name);

  constructor(private readonly searchService: SearchService) {}

  @Delete('clear')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Clear the entire cache (requires key)' })
  @ApiResponse({ status: 204, description: 'Cache cleared successfully' })
  @ApiResponse({ status: 403, description: 'Invalid key' })
  @ApiQuery({ name: 'key', required: true, description: 'Cache clear key (generated at startup)' })
  async clearCache(@Query('key') key: string): Promise<void> {
    const expectedKey = process.env.CACHE_CLEAR_KEY;
    if (!expectedKey || key !== expectedKey) {
      this.logger.warn(`Invalid cache clear key attempt: ${key}`);
      throw new ForbiddenException('Invalid cache clear key');
    }
    this.logger.log('Cache clear key validated, clearing...');
    await this.searchService.clearCache();
  }
}