import { IsArray, IsString, IsOptional, IsInt, Min, IsBoolean, IsDateString } from 'class-validator';
import { Transform } from 'class-transformer';

export class SearchMultipleDto {
  @IsArray()
  @IsString({ each: true })
  readonly channels!: string[];

  @IsString()
  readonly keyword!: string;

  @IsOptional()
  @Transform(({ value }) => parseInt(value, 10))
  @IsInt()
  @Min(1)
  readonly maxPostsPerChannel?: number;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  readonly exactWord?: boolean;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  readonly unique?: boolean;

  @IsOptional()
  @IsDateString()
  readonly fromDate?: string; 

  @IsOptional()
  @IsDateString()
  readonly toDate?: string; 
}