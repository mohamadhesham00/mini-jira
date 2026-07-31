import { HttpException, HttpStatus } from '@nestjs/common';
import { ApiResponseUtil } from './api-response.util';

describe('ApiResponseUtil', () => {
  it('creates a consistent success envelope', () => {
    expect(ApiResponseUtil.success({ id: 'project-id' }, 'Created')).toEqual({
      isSuccess: true,
      message: 'Created',
      data: { id: 'project-id' },
      error: null,
    });
  });

  it('throws an HTTP exception with a consistent error envelope', () => {
    expect.assertions(2);

    try {
      ApiResponseUtil.throwError(
        'Project not found',
        'PROJECT_NOT_FOUND',
        HttpStatus.NOT_FOUND,
      );
    } catch (exception) {
      expect(exception).toBeInstanceOf(HttpException);
      expect((exception as HttpException).getResponse()).toEqual({
        isSuccess: false,
        message: 'Project not found',
        data: null,
        error: { code: 'PROJECT_NOT_FOUND' },
      });
    }
  });
});
