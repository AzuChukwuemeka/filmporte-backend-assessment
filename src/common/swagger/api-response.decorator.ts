import { applyDecorators, HttpStatus, Type } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import { ErrorCode } from '../enums/error-code.enum';

/**
 * Documents an endpoint that returns `{ success: true, data: <model> }`,
 * matching ResponseInterceptor's shape for non-paginated results.
 */
export const ApiSuccessResponse = <TModel extends Type<unknown>>(
  model: TModel,
  status: HttpStatus = HttpStatus.OK,
  description?: string,
) =>
  applyDecorators(
    ApiExtraModels(model),
    ApiResponse({
      status,
      description,
      schema: {
        properties: {
          success: { type: 'boolean', example: true },
          data: { $ref: getSchemaPath(model) },
        },
      },
    }),
  );

/**
 * Documents an endpoint that returns `{ success: true, data: <model>[], meta }`,
 * matching ResponseInterceptor's shape for paginated list results.
 */
export const ApiPaginatedResponse = <TModel extends Type<unknown>>(
  model: TModel,
  description?: string,
) =>
  applyDecorators(
    ApiExtraModels(model),
    ApiResponse({
      status: HttpStatus.OK,
      description,
      schema: {
        properties: {
          success: { type: 'boolean', example: true },
          data: { type: 'array', items: { $ref: getSchemaPath(model) } },
          meta: {
            type: 'object',
            properties: {
              page: { type: 'integer', example: 1 },
              limit: { type: 'integer', example: 10 },
              total: { type: 'integer', example: 42 },
              totalPages: { type: 'integer', example: 5 },
            },
          },
        },
      },
    }),
  );

/**
 * Documents an error response in the app's `{ success: false, error: { code, message } }`
 * shape produced by HttpExceptionFilter.
 */
export const ApiErrorResponse = (
  status: HttpStatus,
  description: string,
  code: ErrorCode,
) =>
  ApiResponse({
    status,
    description,
    schema: {
      properties: {
        success: { type: 'boolean', example: false },
        error: {
          type: 'object',
          properties: {
            code: { type: 'string', example: code },
            message: { type: 'string', example: description },
          },
        },
      },
    },
  });
