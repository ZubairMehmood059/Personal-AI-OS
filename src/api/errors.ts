import type { ApiErrorPayload } from './contracts';

export type ApiErrorKind = 'http' | 'network' | 'timeout' | 'canceled' | 'invalid-response';

interface ApiErrorInit {
  status: number;
  code: string;
  message: string;
  kind?: ApiErrorKind;
  validationErrors?: Record<string, string>;
  path?: string;
  hasBackendPayload?: boolean;
  cause?: unknown;
}

/**
 * Normalized error for every API failure. Never carries request headers or
 * tokens so it is safe to show in UI or log for diagnostics.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly kind: ApiErrorKind;
  readonly validationErrors?: Record<string, string>;
  readonly path?: string;
  readonly hasBackendPayload: boolean;

  constructor(init: ApiErrorInit) {
    super(init.message);
    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code;
    this.kind = init.kind ?? 'http';
    this.validationErrors = init.validationErrors;
    this.path = init.path;
    this.hasBackendPayload = init.hasBackendPayload ?? false;
    this.cause = init.cause;
  }

  get isNetworkError(): boolean {
    return this.kind === 'network';
  }

  get isTimeout(): boolean {
    return this.kind === 'timeout';
  }

  get isCanceled(): boolean {
    return this.kind === 'canceled';
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError || (
    typeof error === 'object' &&
    error !== null &&
    (error as { name?: string }).name === 'ApiError' &&
    typeof (error as { status?: unknown }).status === 'number'
  );
}

export function apiErrorFromPayload(status: number, payload: ApiErrorPayload | null): ApiError {
  const code = typeof payload?.code === 'string' && payload.code
    ? payload.code
    : status === 401
      ? 'UNAUTHORIZED'
      : status === 403
        ? 'FORBIDDEN'
        : `HTTP_${status}`;
  const message = typeof payload?.message === 'string' && payload.message
    ? payload.message
    : defaultMessageForStatus(status);
  const validationErrors = payload?.validationErrors ?? undefined;
  return new ApiError({
    status,
    code,
    message,
    path: payload?.path,
    validationErrors,
    hasBackendPayload: Boolean(payload && (payload.code || payload.message)),
  });
}

function defaultMessageForStatus(status: number): string {
  if (status === 400) return 'The request was invalid.';
  if (status === 401) return 'Your session is no longer valid. Please sign in again.';
  if (status === 403) return 'You do not have permission to perform this action.';
  if (status === 404) return 'The requested resource was not found.';
  if (status === 409) return 'The request conflicts with existing data.';
  if (status >= 500) return 'The server encountered an error. Please try again.';
  return `Request failed (${status}).`;
}

export function networkError(cause?: unknown): ApiError {
  return new ApiError({
    status: 0,
    code: 'NETWORK_ERROR',
    kind: 'network',
    message: 'Unable to reach the server. Check your connection and API URL.',
    cause,
  });
}

export function timeoutError(): ApiError {
  return new ApiError({
    status: 0,
    code: 'REQUEST_TIMEOUT',
    kind: 'timeout',
    message: 'The request timed out. Please try again.',
  });
}

export function canceledError(): ApiError {
  return new ApiError({
    status: 0,
    code: 'REQUEST_CANCELED',
    kind: 'canceled',
    message: 'The request was canceled.',
  });
}

export function invalidResponseError(status: number): ApiError {
  return new ApiError({
    status,
    code: 'INVALID_RESPONSE',
    kind: 'invalid-response',
    message: 'The server returned an unreadable response.',
  });
}

export function sessionExpiredError(): ApiError {
  return new ApiError({
    status: 401,
    code: 'SESSION_EXPIRED',
    message: 'Your session has expired. Please sign in again.',
  });
}

/** True when a failure means the access token was rejected and a refresh may help. */
export function isUnauthorizedLike(error: unknown): boolean {
  if (!isApiError(error)) return false;
  if (error.status === 401) return true;
  // Spring Security answers an unauthenticated request with an empty 403 before
  // the JWT filter succeeds. Backend-authored 403s include a JSON error code.
  return error.status === 403 && !error.hasBackendPayload;
}

/**
 * Centralized user-facing message mapping for 401/403/404/5xx and transport
 * failures. Validation errors surface the first field message.
 */
export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!isApiError(error)) {
    if (error instanceof Error && error.message) return error.message;
    return fallback;
  }
  if (error.kind === 'timeout') return 'The request timed out. Please try again.';
  if (error.kind === 'network') return 'Unable to reach the server. Check your connection and try again.';
  if (error.kind === 'canceled') return 'The request was canceled.';
  if (error.status === 401) {
    if (error.code === 'SESSION_EXPIRED') return 'Your session has expired. Please sign in again.';
    if (!error.hasBackendPayload) return 'Your session has expired. Please sign in again.';
    return error.message || 'Invalid email or password.';
  }
  if (error.status === 403) {
    // Non-JSON 403 from Spring Security means the token was not accepted.
    if (!error.hasBackendPayload) return 'Your session has expired. Please sign in again.';
    return error.message || 'You do not have permission to perform this action.';
  }
  if (error.status === 404) {
    return error.message || 'The requested resource was not found.';
  }
  if (error.status >= 500) {
    return error.message && error.message !== 'An unexpected error occurred'
      ? error.message
      : 'The server encountered an error. Please try again.';
  }
  if (error.validationErrors) {
    const first = Object.values(error.validationErrors)[0];
    if (first) return first;
  }
  return error.message || fallback;
}

export function getFieldErrors(error: unknown): Record<string, string> {
  if (!isApiError(error) || !error.validationErrors) return {};
  return error.validationErrors;
}
