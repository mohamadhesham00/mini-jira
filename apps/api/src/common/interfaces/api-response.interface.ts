export interface ApiError {
  code: string;
  details?: unknown;
}

export interface ApiResponse<T> {
  isSuccess: boolean;
  message: string;
  data: T | null;
  error: ApiError | null;
}
