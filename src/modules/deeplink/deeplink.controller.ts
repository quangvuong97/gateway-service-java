import { Controller, Get, Header, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { DeeplinkService } from './deeplink.service';
import { DeeplinkQueryDto } from './dto/deeplink.query';

@ApiTags('DeepLink')
@Controller('dl')
export class DeeplinkController {
  constructor(private readonly deeplinkService: DeeplinkService) {}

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
  async redirectToDeepLinkForAll(@Query() query: DeeplinkQueryDto, @Req() req: Request, @Res() res: Response) {
    const userAgent = req.headers['user-agent'] || '';
    const platform = this.deeplinkService.detectPlatform(userAgent);

    const deeplink = this.deeplinkService.buildDeeplinkForAll(query);
    const { appStoreUrl, playStoreUrl, intentUrl } = this.deeplinkService.getStoreUrlsForAll(query, platform);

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
