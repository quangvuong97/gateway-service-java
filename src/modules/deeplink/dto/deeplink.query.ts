import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { DeeplinkType } from './deeplink.type';

export class DeeplinkQueryDto {
  @ApiProperty({
    description: 'Loại deeplink: challenges, exams',
    enum: DeeplinkType,
    example: DeeplinkType.CHALLENGE,
  })
  @IsNotEmpty({ message: 'Type is required' })
  @IsEnum(DeeplinkType, { message: 'Type must be one of: challenges, exams' })
  @Transform(({ value }) => value?.toLowerCase())
  type: DeeplinkType;

  @ApiProperty({
    description: 'ID của resource',
    example: '14',
    type: Number,
  })
  @IsNotEmpty({ message: 'ID is required' })
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'ID must be a number' })
  id: number;

  @ApiProperty({
    description:
      'Query parameters bổ sung đã được URL encode. Ví dụ: queryParams=tab%3Ddetails%26mode%3Dpreview (tương đương tab=details&mode=preview)',
    required: false,
    type: String,
    example: 'tab%3Ddetails%26mode%3Dpreview',
  })
  @IsOptional()
  @IsString()
  queryParams?: string;
}
