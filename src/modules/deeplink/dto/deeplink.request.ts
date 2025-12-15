import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsNumber, IsObject, IsOptional, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';
import { DeeplinkType } from './deeplink.type';

export class DeeplinkRequestDto {
  @ApiProperty({
    description: 'Loại deeplink: challenges, exams, posts, users, events',
    enum: DeeplinkType,
    example: DeeplinkType.CHALLENGE,
  })
  @IsNotEmpty({ message: 'Type is required' })
  @IsEnum(DeeplinkType, { message: 'Type must be one of: challenges, exams, posts, users, events' })
  @Transform(({ value }) => value?.toLowerCase())
  type: DeeplinkType;

  @ApiProperty({
    description: 'ID của resource',
    example: '14',
  })
  @ValidateIf(
    (object: DeeplinkRequestDto) => object.type === DeeplinkType.CHALLENGE || object.type === DeeplinkType.EXAM,
    { message: 'ID is required for challenges or exams' },
  )
  @IsNotEmpty({ message: 'ID is required for challenges or exams' })
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'ID must be a number' })
  id: number;

  @ApiProperty({
    description: 'Các query parameters bổ sung (optional)',
    type: Object,
    required: false,
    example: { tab: 'details', filter: 'active' },
  })
  @IsOptional()
  @IsObject({ message: 'Query params must be an object' })
  @ValidateIf((o) => o.queryParams !== undefined && o.queryParams !== null)
  queryParams?: Record<string, string>;
}
