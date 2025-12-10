import { Controller, Get, Header, Param, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { DeeplinkService } from './deeplink.service';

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
}
