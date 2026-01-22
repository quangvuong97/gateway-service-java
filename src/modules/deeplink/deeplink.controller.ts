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
    required: false,
  })
  @ApiQuery({ name: 'id', description: 'ID của resource', type: Number, example: 14, required: false })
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
    const { headers, protocol, originalUrl } = req;
    const userAgent = headers['user-agent'] || '';

    // Build full URL for og:url meta tag
    // Check X-Forwarded-Proto header for accurate protocol (when behind reverse proxy)
    const forwardedProto = req.get('x-forwarded-proto');
    const actualProtocol = forwardedProto || protocol;
    const host = req.get('host');
    const fullUrl = `${actualProtocol}://${host}${originalUrl}`;

    // Handle request logic in service
    const { html, statusCode, shouldCache } = this.deeplinkService.handleDeeplinkRequest(query, userAgent, fullUrl);

    // Set cache headers for crawlers
    if (shouldCache) {
      res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
    }

    return res.status(statusCode).send(html);
  }
}
