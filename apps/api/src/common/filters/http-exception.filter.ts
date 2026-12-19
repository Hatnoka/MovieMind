import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { Response } from 'express';
import { RequestWithId } from '../middleware/request-id.middleware';

export interface ErrorDetail {
  field: string;
  reason: string;
}

interface StructuredExceptionPayload {
  code?: string;
  message?: string | string[];
  details?: ErrorDetail[];
}

function mapStatusToErrorCode(status: number): string {
  switch (status) {
    case HttpStatus.BAD_REQUEST:
      return 'ERR_VALIDATION_FAILED';
    case HttpStatus.UNAUTHORIZED:
      return 'ERR_UNAUTHORIZED';
    case HttpStatus.FORBIDDEN:
      return 'ERR_FORBIDDEN';
    case HttpStatus.NOT_FOUND:
      return 'ERR_RESOURCE_NOT_FOUND';
    case HttpStatus.CONFLICT:
      return 'ERR_DUPLICATE_RESOURCE';
    case HttpStatus.UNPROCESSABLE_ENTITY:
      return 'ERR_UNPROCESSABLE_ENTITY';
    case HttpStatus.TOO_MANY_REQUESTS:
      return 'ERR_RATE_LIMITED';
    case HttpStatus.SERVICE_UNAVAILABLE:
      return 'ERR_SERVICE_UNAVAILABLE';
    default:
      return status >= 500 ? 'ERR_INTERNAL_SERVER_ERROR' : `ERR_HTTP_${status}`;
  }
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithId>();

    const headerRequestId = request.headers['x-request-id'];
    const requestId =
      request.requestId ??
      (typeof headerRequestId === 'string' && headerRequestId.length > 0
        ? headerRequestId
        : randomUUID());

    if (!response.getHeader('X-Request-Id')) {
      response.setHeader('X-Request-Id', requestId);
    }

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'ERR_INTERNAL_SERVER_ERROR';
    let message = 'Internal server error.';
    let details: ErrorDetail[] | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      code = mapStatusToErrorCode(status);
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const payload = exceptionResponse as StructuredExceptionPayload;
        if (typeof payload.code === 'string' && payload.code.length > 0) {
          code = payload.code;
        }
        if (Array.isArray(payload.message)) {
          message = 'Input validation failed.';
          details = payload.message.map((reason) => ({ field: 'body', reason }));
        } else if (typeof payload.message === 'string' && payload.message.length > 0) {
          message = payload.message;
        } else {
          message = 'Request failed.';
        }
        if (Array.isArray(payload.details)) {
          details = payload.details;
        }
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        status = HttpStatus.CONFLICT;
        code = 'ERR_DUPLICATE_RESOURCE';
        message = 'A resource with the same unique identifier already exists.';
      } else if (exception.code === 'P2025') {
        status = HttpStatus.NOT_FOUND;
        code = 'ERR_RESOURCE_NOT_FOUND';
        message = 'Requested resource was not found.';
      } else if (exception.code === 'P2003') {
        status = HttpStatus.BAD_REQUEST;
        code = 'ERR_VALIDATION_FAILED';
        message = 'Referenced resource does not exist or is protected by active references.';
      } else {
        this.logger.error(`Unhandled Prisma error [${exception.code}] on requestId=${requestId}`);
      }
    } else {
      this.logger.error(
        `Unhandled exception on requestId=${requestId}: ${
          exception instanceof Error ? exception.message : 'unknown error'
        }`,
      );
    }

    const errorBody: { code: string; message: string; details?: ErrorDetail[] } = {
      code,
      message,
    };
    if (details && details.length > 0) {
      errorBody.details = details;
    }

    response.status(status).json({
      success: false,
      error: errorBody,
      meta: {
        requestId,
        timestamp: new Date().toISOString(),
      },
    });
  }
}
