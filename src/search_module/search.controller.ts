import { Controller, Get, Post, Body, Query, BadRequestException, Logger, UsePipes, ValidationPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiBody, ApiExtraModels } from '@nestjs/swagger';
import { SearchService, Post as PostEntity } from './search.service';
import { SearchMultipleDto } from '../dto/search-multiple.dto';
import { MultiSearchResponse, PostDto } from '../dto/search-response.dto';
import { extractChannelName } from '../utils/channel.util';

@ApiTags('search')
@ApiExtraModels(PostDto)
@Controller('search')
export class SearchController {
  private readonly logger = new Logger(SearchController.name);

  constructor(private searchService: SearchService) {}

 
  @Get()
  @ApiOperation({ summary: 'Search posts in a single channel by keyword' })
  @ApiResponse({ status: 200, description: 'Successful search' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiQuery({ name: 'channel', required: true, description: 'Channel username (without @) or link (https://t.me/...)' })
  @ApiQuery({ name: 'keyword', required: true, description: 'Keyword or hashtag (e.g. "art" or "#art")' })
  @ApiQuery({ name: 'limit', required: false, description: 'Maximum number of posts to check (0 = unlimited)', type: Number })
  @ApiQuery({ name: 'exactWord', required: false, description: 'If true, match exact word (not substring)', type: Boolean })
  @ApiQuery({ name: 'fromDate', required: false, description: 'ISO date string (e.g. 2026-07-01T00:00:00.000Z)' })
  @ApiQuery({ name: 'toDate', required: false, description: 'ISO date string (e.g. 2026-07-31T23:59:59.999Z)' })
  @ApiQuery({ name: 'unique', required: false, description: 'If true, remove duplicate posts (text similarity ≥ 30%)', type: Boolean })
  async searchSingle(
    @Query('channel') channel: string,
    @Query('keyword') keyword: string,
    @Query('limit') limit?: string,
    @Query('exactWord') exactWord?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('unique') unique?: string,
  ): Promise<{ count: number; posts: PostEntity[] }> {
    if (!channel || !keyword) {
      throw new BadRequestException('channel and keyword are required');
    }

    const maxPosts = limit ? parseInt(limit, 10) : 50;
    if (isNaN(maxPosts) || maxPosts < 0) {
      throw new BadRequestException('limit must be a non-negative integer');
    }

    const exact = exactWord === 'true' || exactWord === '1' || exactWord === 'yes';
    const uniqueEnabled = unique === 'true' || unique === '1' || unique === 'yes';
    const channelName = extractChannelName(channel);

    const from = fromDate ? new Date(fromDate) : undefined;
    const to = toDate ? new Date(toDate) : undefined;

    if (from && isNaN(from.getTime())) {
      throw new BadRequestException('Invalid fromDate format');
    }
    if (to && isNaN(to.getTime())) {
      throw new BadRequestException('Invalid toDate format');
    }

    try {
      const posts = await this.searchService.searchChannel(
        channelName,
        keyword,
        maxPosts,
        exact,
        from,
        to,
        uniqueEnabled,
      );
      return { count: posts.length, posts };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(`Search failed: ${errorMessage}`);
      throw new BadRequestException(errorMessage);
    }
  }


  @Post('multiple')
  @ApiOperation({ summary: 'Search posts across multiple channels asynchronously' })
  @ApiResponse({
    status: 200,
    description: 'Search results grouped by channel',
    type: MultiSearchResponse,
  })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiBody({
    type: SearchMultipleDto,
    examples: {
      example1: {
        summary: 'Search in two channels with date filter (16 July – 30 July)',
        value: {
          channels: ['https://t.me/VoidHubPortal', 'bredymalishonnogo'],
          keyword: 'XXZ',
          maxPostsPerChannel: 20,
          exactWord: false,
          unique: false,
          fromDate: '2026-07-30T00:00:00.000Z',
          toDate: '2026-08-10T23:59:59.999Z',
        },
      },
    },
  })
  @UsePipes(new ValidationPipe({ transform: true }))
  async searchMultiple(
    @Body() dto: SearchMultipleDto,
  ): Promise<MultiSearchResponse> {
    const { channels, keyword, maxPostsPerChannel, exactWord, unique, fromDate, toDate } = dto;

    if (!channels || channels.length === 0) {
      throw new BadRequestException('At least one channel is required');
    }

    const channelNames = channels.map(ch => extractChannelName(ch));

    const from = fromDate ? new Date(fromDate) : undefined;
    const to = toDate ? new Date(toDate) : undefined;

    if (from && isNaN(from.getTime())) {
      throw new BadRequestException('Invalid fromDate format');
    }
    if (to && isNaN(to.getTime())) {
      throw new BadRequestException('Invalid toDate format');
    }

    try {
      const grouped = await this.searchService.searchMultipleChannels(
        channelNames,
        keyword,
        maxPostsPerChannel || 50,
        exactWord || false,
        unique || false,
        from,
        to,
      );
      return { channels: grouped };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(`Multi-search failed: ${errorMessage}`);
      throw new BadRequestException(errorMessage);
    }
  }
}