import { ApiProperty } from '@nestjs/swagger';

export class PostDto {
  @ApiProperty({ example: 'VoidHubPortal_123' })
  id!: string;

  @ApiProperty({ example: 'Пример текста поста' })
  text!: string;

  @ApiProperty({ example: '2026-07-29T12:00:00.000Z' })
  date!: Date;

  @ApiProperty({ example: 10 })
  views!: number;

  @ApiProperty({ example: ['#art'] })
  hashtags!: string[];

  @ApiProperty({ example: ['https://example.com/image.jpg'] })
  images!: string[];

  @ApiProperty({ example: ['https://example.com/video.mp4'] })
  videos!: string[];
}

export class MultiSearchResponse {
  @ApiProperty({
    type: 'object',
    additionalProperties: {
      type: 'array',
      items: { $ref: '#/components/schemas/PostDto' },
    },
    example: {
      VoidHubPortal: [
        {
          id: 'VoidHubPortal_1371',
          text: '#art',
          date: '2026-07-23T13:17:27.000Z',
          views: 19,
          hashtags: ['#art'],
          images: ['https://cdn4.telesco.pe/file/...jpg'],
          videos: [],
        },
      ],
      bredymalishonnogo: [
        {
          id: 'bredymalishonnogo_123',
          text: 'Пример поста из канала bredymalishonnogo',
          date: '2026-07-29T12:00:00.000Z',
          views: 100,
          hashtags: ['#news'],
          images: [],
          videos: [],
        },
      ],
    },
  })
  channels!: {
    [channel: string]: PostDto[];
  };
}