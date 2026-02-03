import { AsyncLocalStorage } from 'async_hooks';
import { IncomingHttpHeaders } from 'http';
import { join } from 'path';
import { Readable } from 'stream';

import { Inject, Injectable, Logger, NestMiddleware, RequestMethod } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientKafka } from '@nestjs/microservices';
import { AxiosResponse } from 'axios';
import { NextFunction, Request, Response } from 'express';
import * as FormData from 'form-data';
import { match } from 'path-to-regexp';
import { stringify } from 'qs';
import { CHeaderFields, EJsonConfig } from 'src/common/constants';
import { BadRequestException } from 'src/common/exceptions/badRequest.exception';
import { EKafkaOutputTopic, KAFKA_CLIENT_SERVICE_PROVIDER, requestKafkaPayload } from 'src/common/utils/kafka.utils';
import { TransformUtils } from 'src/common/utils/transform.utils';
import { InternalHttpService } from 'src/shared/modules/httpService/internalHttpService';

import { AuthContext } from '../interceptor/interface';

import { ErrorConfig } from 'src/common/exceptions/errorConfig';
import { EActionLogType, EClientType, IActionLogPayload } from './middleware.type';

declare global {
  namespace Express {
    interface Request {
      files?: Express.Multer.File[] | { [fieldname: string]: Express.Multer.File[] };
    }
  }
}

@Injectable()
export class ProxyMiddleware implements NestMiddleware {
  private services: { [key: string]: string };

  private routes: { method: RequestMethod; pattern: string; actionLogType: EActionLogType }[] = [
    { method: RequestMethod.GET, pattern: '/library-service/v1/library', actionLogType: EActionLogType.VIEW },
    { method: RequestMethod.GET, pattern: '/library-service/v1/category', actionLogType: EActionLogType.VIEW },
  ];

  private compiledRoutes = this.routes.reduce((map, { method, pattern, actionLogType }) => {
    if (!map.has(method)) map.set(method, []);
    map.get(method)!.push({ pattern, actionLogType });
    return map;
  }, new Map<RequestMethod, { pattern: string; actionLogType: EActionLogType }[]>());

  private readonly SWAGGER_PATTERNS = [
    '/auth-service/api',
    '/user-service/api',
    '/content-service/api',
    '/storage-service/api',
    '/notification-service/api',
    '/challenge-service/api',
  ];

  private readonly DEEPLINK_REDIRECT_PATTERN = /^\/dl\/challenge\/[^/]+$/;

  private readonly DEEPLINK_SHARE_PATTERN = /^\/dl\/share$/;

  constructor(
    private configService: ConfigService,
    private readonly internalHttpService: InternalHttpService,
    private readonly als: AsyncLocalStorage<AuthContext>,
    @Inject(KAFKA_CLIENT_SERVICE_PROVIDER) private readonly kafkaClient: ClientKafka,
  ) {
    this.services = this.configService.get(EJsonConfig.LIST_SERVICE);
  }

  async use(req: Request, res: Response, next: NextFunction) {
    // Skip proxy for deeplink redirect route - handled by DeeplinkController
    // Match pattern: /dl/challenge/{challengeSessionId}
    // Match pattern: /dl/share
    const pathWithoutQuery = req.originalUrl.split('?')[0];
    if (this.DEEPLINK_REDIRECT_PATTERN.test(pathWithoutQuery) || this.DEEPLINK_SHARE_PATTERN.test(pathWithoutQuery)) {
      return next();
    }

    const [, serviceKey, pathWithQuery] = req.originalUrl.match(/^\/([^/]+)(.*)$/);
    let service = this.services[serviceKey];

    // GET /:code → proxy sang notification-service/v1/dl/:code (link mở từ browser/email, không cần X-Client-Type)
    const notificationService = this.services['notification-service'];
    const singleCodeMatch = pathWithoutQuery.match(/^\/([^/]+)$/);
    const reservedForCode = new Set([
      'healthz',
      'dl',
      'auth-service',
      'user-service',
      'content-service',
      'storage-service',
      'notification-service',
      'challenge-service',
    ]);
    const isSingleCode =
      singleCodeMatch && !reservedForCode.has(singleCodeMatch[1]) && !this.services[singleCodeMatch[1]];
    if (req.method === 'GET' && notificationService && isSingleCode) {
      const code = singleCodeMatch[1];
      service = notificationService;
      Object.assign(req, { proxyPath: `/v1/dl/${code}`, proxyServiceKey: 'notification-service' });
    }

    const authContext = this.als.getStore() as AuthContext;
    let clientType: EClientType;
    if (isSingleCode) {
      clientType = EClientType.APP;
    } else if (this.isSwaggerPath(req.originalUrl)) {
      clientType = EClientType.CMS;
    } else {
      clientType = this.validateClientType(
        authContext?.clientType || (req.headers[CHeaderFields.X_CLIENT_TYPE] as string),
      );
    }

    if (!service) return next();

    const reqWithProxy = req as Request & { proxyPath?: string; proxyServiceKey?: string };
    const targetPath = reqWithProxy.proxyPath ?? pathWithQuery;
    const targetServiceKey = reqWithProxy.proxyServiceKey ?? serviceKey;

    const pathForRequest = targetPath.split('?')[0];

    Logger.log({
      message: `${req.method} ${pathForRequest}`,
      payload: JSON.stringify({ query: req.query, body: req.body, params: req.params }),
      context: targetServiceKey,
    });

    const { data, headers } = this.handleRequestData(req);

    headers[CHeaderFields.USER_ID] = authContext?.userId;
    headers[CHeaderFields.PROVIDER] = authContext?.provider;
    headers[CHeaderFields.AUTHORITIES] = authContext?.authorities?.join(',');
    headers[CHeaderFields.X_CLIENT_TYPE] = clientType;
    headers[CHeaderFields.X_FORWARD_ORIGIN] = req.headers[CHeaderFields.X_FORWARD_ORIGIN];

    try {
      const response = await this.internalHttpService.axiosRef({
        method: req.method,
        url: join(service, pathForRequest),
        params: req.query,
        data,
        headers: {
          ...headers,
          Cookie: req.headers.cookie, // Chuyển cookie từ origin request sang
        },
        paramsSerializer: (params) => stringify(params), // Giải quyết vấn đề serialize params
        responseType: 'stream', // Chuyển tất cả thành stream (do phải trả về trực tiếp các file .js, png,... (trang api là 1 vd))
      });

      Object.keys(response.headers).forEach((header) => {
        res.setHeader(header, response.headers[header]);
      });
      this.handelLogAction(req, response);

      return response.data.pipe(res);
    } catch (error) {
      if (error.code === 'ECONNREFUSED')
        return res.send({
          code: 'ECONNREFUSED',
          message: `${serviceKey} đang bảo trì hoặc không phản hồi. Vui lòng thử lại sau.`,
        });

      if (error.response?.data) {
        const streamContent = await new Promise<string>((resolve, reject) => {
          const readableStream = Readable.from(error.response.data);
          let readableData = '';
          readableStream.on('data', (chunk) => {
            readableData += chunk.toString();
          });
          readableStream.on('end', () => {
            resolve(readableData);
          });
          readableStream.on('error', (err) => {
            reject(err);
          });
        });

        let parsedContent: object | string;
        try {
          parsedContent = JSON.parse(streamContent);
        } catch (e) {
          parsedContent = streamContent;
        }
        return res.status(error.response?.status || 500).send(parsedContent);
      }

      throw new BadRequestException(error && error.message, 500);
    }
  }

  private validateClientType(clientType: string | undefined): EClientType {
    if (!clientType) {
      throw new BadRequestException(ErrorConfig.CLIENT_TYPE_REQUIRED);
    }

    const normalizedClientType = clientType.toLowerCase();
    if (!Object.values(EClientType).includes(normalizedClientType as EClientType)) {
      throw new BadRequestException(ErrorConfig.INVALID_CLIENT_TYPE);
    }

    return normalizedClientType as EClientType;
  }

  private isSwaggerPath(path: string): boolean {
    return this.SWAGGER_PATTERNS.some((pattern) => path.startsWith(pattern));
  }

  private handleRequestData(req: Request): { data: unknown; headers: IncomingHttpHeaders } {
    const isMultipart = req.headers['content-type']?.includes('multipart/form-data');

    if (isMultipart) {
      if (!req.headers['content-type']?.includes('boundary')) {
        throw new BadRequestException('Invalid multipart/form-data: Missing boundary');
      }
      if (!req.files || (Array.isArray(req.files) && req.files.length === 0) || Object.keys(req.files).length === 0) {
        throw new BadRequestException('Invalid multipart/form-data: No files provided');
      }
    }

    if (isMultipart) {
      const form = new FormData();

      // Xử lý req.body
      if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
        Object.keys(req.body).forEach((key) => form.append(key, req.body[key]));
      } else {
        Logger.warn('No valid body data found in multipart request', { path: req.originalUrl });
      }

      // Xử lý req.files
      const files = Array.isArray(req.files) ? req.files : Object.values(req.files).flat();
      files.forEach((file) => {
        if (!file.buffer || !file.originalname || !file.mimetype) {
          throw new BadRequestException(`Invalid file data: ${file.fieldname}`);
        }
        form.append(file.fieldname, file.buffer, { filename: file.originalname, contentType: file.mimetype });
      });

      // Xóa content-length để FormData tự tính
      const headers = { ...req.headers };
      delete headers['content-length'];
      return { data: form, headers: { ...headers, ...form.getHeaders() } };
    }

    const headers = { ...req.headers };
    delete headers['content-length'];
    return { data: req.body, headers };
  }

  private matchRoute(method: string, url: string) {
    const routes = this.compiledRoutes.get(RequestMethod[method]);
    if (!routes) return false;

    return routes.find((route) => match(route.pattern, { decode: decodeURIComponent })(url));
  }

  private async handelLogAction(req: Request, response: AxiosResponse) {
    const xActionLog = req.headers[CHeaderFields.X_ACTION_LOG];
    const method = RequestMethod[req.method];
    const [path] = req.originalUrl.split('?');
    const { page } = req.query;

    if (xActionLog !== 'true' && method === RequestMethod.GET) return; // chỉ ghi nhận khi api được call ở màn nhất định
    if (page && page !== '1' && method === RequestMethod.GET) return; // chỉ ghi nhận lần đầu vào màn hình
    const matchRoute = this.matchRoute(req.method, path);
    if (!matchRoute) return;

    const { userId } = this.als.getStore();
    const payload: IActionLogPayload = {
      path,
      method,
      actionLogType: matchRoute.actionLogType,
      userAgent: req.headers['user-agent'],
      timestamp: Date.now(),
      // ipAddress: req.headers['X-Forwarded-For'],
      userId,
      requestData: req.body,
      data:
        matchRoute.actionLogType === EActionLogType.VIEW ? undefined : await TransformUtils.streamToJson(response.data),
    };
    const kafkaPayload = requestKafkaPayload(payload, EKafkaOutputTopic.REQUEST_LOG_ACTION);
    const subscription = this.kafkaClient.emit(EKafkaOutputTopic.REQUEST_LOG_ACTION, kafkaPayload).subscribe({
      next: () => Logger.log(`Emit topic ${EKafkaOutputTopic.REQUEST_LOG_ACTION} success`),
      error: (err) => Logger.error(`Failed to emit topic ${EKafkaOutputTopic.REQUEST_LOG_ACTION}: ${err.message}`),
      complete: () => subscription.unsubscribe(),
    });
  }
}
