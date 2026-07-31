export interface ApiErrorDetails {
  code: string;
  details?: unknown;
}

export interface ApiResponse<T> {
  isSuccess: boolean;
  message: string;
  data: T | null;
  error: ApiErrorDetails | null;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
