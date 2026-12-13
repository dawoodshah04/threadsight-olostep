import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { MineMode } from '../../olostep/olostep.types';

export class MineRequestDto {
  @IsIn(['single', 'compare'])
  mode!: MineMode;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(3)
  @IsString({ each: true })
  targets!: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  sources?: string[];

  @IsOptional()
  @IsInt()
  @Min(3)
  @Max(20)
  limit?: number;

  @IsOptional()
  @IsString()
  apiKey?: string;
}
