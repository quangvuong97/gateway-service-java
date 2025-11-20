import { Controller, Get, Header, Param, Res } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';

@ApiTags('DeepLink')
@Controller('dl')
export class DeeplinkController {
  @Get('challenge/:challengeSessionId')
  @ApiOperation({ summary: 'Redirect đến deeplink cho mobile app' })
  @ApiParam({ name: 'challengeSessionId', description: 'ID của challenge session', example: '14' })
  @Header('Content-Type', 'text/html')
  async redirectToDeepLink(@Param('challengeSessionId') challengeSessionId: string, @Res() res: Response) {
    const deeplink = `getx://deeplink.getx.app/challenges/${challengeSessionId}`;

    const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Redirecting...</title>
    </head>
    <body>
      <p>Redirecting...</p>
      <script>
        window.location.href = '${deeplink}';
      </script>
    </body>
    </html>
  `;

    return res.send(html);
  }
}
