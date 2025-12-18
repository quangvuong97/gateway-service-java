import {
  Controller,
  Get,
  Header,
  Param,
  Query,
  Req,
  Res,
  UsePipes,
  UseInterceptors,
  ValidationPipe,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { DeeplinkService } from './deeplink.service';
import { DeeplinkQueryDto } from './dto/deeplink.query';
import { FilterTrackingParamsPipe } from './pipes/filter-tracking-params.pipe';
import { FilterTrackingParamsInterceptor } from './interceptors/filter-tracking-params.interceptor';

@ApiTags('DeepLink')
@Controller('dl')
export class DeeplinkController {
  constructor(private readonly deeplinkService: DeeplinkService) {}

  @Get('challenge/:challengeSessionId')
  @ApiOperation({ summary: 'Redirect đến deeplink cho mobile app với smart detection' })
  @ApiParam({ name: 'challengeSessionId', description: 'ID của challenge session', example: '14' })
  @Header('Content-Type', 'text/html')
  async redirectToDeepLink(
    @Param('challengeSessionId') challengeSessionId: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const userAgent = req.headers['user-agent'] || '';
    const platform = this.deeplinkService.detectPlatform(userAgent);
    const deeplink = this.deeplinkService.buildDeeplink(challengeSessionId);
    const { appStoreUrl, playStoreUrl, intentUrl } = this.deeplinkService.getStoreUrls(challengeSessionId, platform);
    const html = this.deeplinkService.generateSmartRedirectHTML({
      deeplink,
      platform,
      appStoreUrl,
      playStoreUrl,
      intentUrl,
    });

    return res.send(html);
  }

  @Get('share')
  @ApiOperation({
    summary: 'Redirect đến deeplink cho mobile app với smart detection (GET method với query params validation)',
  })
  @ApiQuery({
    name: 'type',
    description: 'Loại deeplink: challenge, exam',
    enum: ['challenge', 'exam'],
    example: 'challenge',
  })
  @ApiQuery({ name: 'id', description: 'ID của resource', type: Number, example: 14 })
  @ApiQuery({
    name: 'queryParams',
    description: 'Query parameters bổ sung đã URL encode (optional). Ví dụ: queryParams=tab%3Ddetails%26mode%3Dpreview',
    required: false,
    type: String,
  })
  @ApiQuery({
    name: 'Additional params',
    description: 'Hoặc truyền params riêng lẻ (optional). Ví dụ: ?tab=details&filter=active',
    required: false,
  })
  @Header('Content-Type', 'text/html')
  @UseInterceptors(FilterTrackingParamsInterceptor) // Filter tracking params from req.query before pipes
  @UsePipes(
    new FilterTrackingParamsPipe(), // Secondary defense layer for @Query() decorator
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false, // Allow additional query params (filter, sort, etc.)
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  )
  async redirectToDeepLinkForAll(@Query() query: DeeplinkQueryDto, @Req() req: Request, @Res() res: Response) {
    const userAgent = req.headers['user-agent'] || '';
    const platform = this.deeplinkService.detectPlatform(userAgent);

    // Extract additional params ngoài type, id và queryParams (already filtered)
    const { type, id, queryParams, ...additionalParams } = req.query;

    // Parse và merge query params (logic xử lý ở service)
    const sanitizedQuery = this.deeplinkService.parseAndMergeQueryParams(query.queryParams, additionalParams);

    const deeplink = this.deeplinkService.buildDeeplinkForAll(query.type, query.id, sanitizedQuery);
    const { appStoreUrl, playStoreUrl, intentUrl } = this.deeplinkService.getStoreUrlsForAll(
      query.type,
      query.id,
      platform,
      sanitizedQuery,
    );

    const html = this.deeplinkService.generateSmartRedirectHTMLForAll({
      deeplink,
      platform,
      appStoreUrl,
      playStoreUrl,
      intentUrl,
      type: query.type,
      id: query.id,
    });

    return res.send(html);
  }
}
