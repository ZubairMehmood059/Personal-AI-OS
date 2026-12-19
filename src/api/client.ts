import { getApiBaseUrl, getApiTimeoutMs } from './config';
import type { ApiErrorPayload, AuthResponseDto } from './contracts';
import {
  ApiError,
  apiErrorFromPayload,
  canceledError,
  invalidResponseError,
  networkError,
  sessionExpiredError,
  timeoutError,
} from './errors';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  /** Attach the current Bearer access token (default true). */
  auth?: boolean;
  timeoutMs?: number;
  /** Optional caller cancellation; cancels only this request. */
  signal?: AbortSignal;
  headers?: Record<string, string>;
  /** Set to false to skip the automatic refresh-and-retry on an auth rejection. */
  retryOnUnauthorized?: boolean;
}

export interface RefreshedSession {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresInSeconds: number;
  user: AuthResponseDto['user'];
}

export interface AuthBridge {
  getAccessToken: () => string | null;
  getRefreshToken: () => Promise<string | null>;
  onSessionRefreshed: (session: RefreshedSession) => Promise<void> | void;
  onRefreshFailed: () => Promise<void> | void;
}

let authBridge: AuthBridge | null = null;
let refreshInFlight: Promise<RefreshedSession> | null = null;

/**
 * Connects the API client to the auth store without importing it (avoids a
 * circular dependency). The store owns token persistence and session state.
 */
export function configureAuthBridge(bridge: AuthBridge | null): void {
  authBridge = bridge;
}

function buildUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { name?: string }).name === 'AbortError'
  );
}

async function performFetch(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  let canceled = false;

  const onExternalAbort = () => {
    canceled = true;
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      canceled = true;
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (timedOut) throw timeoutError();
    if (canceled || isAbortError(error)) throw canceledError();
    throw networkError(error);
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

function parseJsonSafely<T>(text: string): T | null {
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function safeRefreshFailed(bridge: AuthBridge): Promise<void> {
  try {
    await bridge.onRefreshFailed();
  } catch {
    // The local clear in the store is best-effort; never mask the auth error.
  }
}

/**
 * Rotates the refresh token with single-flight semantics. Concurrent callers
 * (including queued 401 retries) share one `/auth/refresh` request, so a
 * rotated token is never replayed. Any failure clears the session.
 */
export async function refreshSession(): Promise<RefreshedSession> {
  if (refreshInFlight) return refreshInFlight;

  const promise = (async (): Promise<RefreshedSession> => {
    const bridge = authBridge;
    if (!bridge) throw sessionExpiredError();

    let refreshToken: string | null = null;
    try {
      refreshToken = await bridge.getRefreshToken();
    } catch {
      refreshToken = null;
    }
    if (!refreshToken) {
      await safeRefreshFailed(bridge);
      throw sessionExpiredError();
    }

    let failed = false;
    const fail = async (): Promise<never> => {
      failed = true;
      await safeRefreshFailed(bridge);
      throw sessionExpiredError();
    };

    try {
      const response = await performFetch(
        buildUrl('/auth/refresh'),
        {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        },
        getApiTimeoutMs(),
      );
      if (!response.ok) return await fail();

      const text = await response.text().catch(() => '');
      const data = parseJsonSafely<AuthResponseDto>(text);
      if (!data?.accessToken || !data?.refreshToken || !data?.user) {
        return await fail();
      }

      const session: RefreshedSession = {
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        accessTokenExpiresInSeconds: Number(data.accessTokenExpiresInSeconds ?? 900),
        user: data.user,
      };
      await bridge.onSessionRefreshed(session);
      return session;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'SESSION_EXPIRED' && failed) throw error;
      return await fail();
    }
  })();

  refreshInFlight = promise;
  try {
    return await promise;
  } finally {
    if (refreshInFlight === promise) refreshInFlight = null;
  }
}

async function executeRequest<T>(
  path: string,
  options: RequestOptions,
  hasRetried: boolean,
): Promise<T> {
  const {
    method = 'GET',
    body,
    auth = true,
    timeoutMs = getApiTimeoutMs(),
    signal,
    headers = {},
    retryOnUnauthorized = true,
  } = options;

  const accessToken = auth ? authBridge?.getAccessToken() ?? null : null;
  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
  };
  if (body !== undefined) requestHeaders['Content-Type'] = 'application/json';
  if (accessToken && !headers.Authorization) requestHeaders.Authorization = `Bearer ${accessToken}`;
  Object.assign(requestHeaders, headers);

  const response = await performFetch(
    buildUrl(path),
    {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    timeoutMs,
    signal,
  );

  if (response.status === 204) return undefined as T;

  const text = await response.text().catch(() => '');

  if (!response.ok) {
    const payload = parseJsonSafely<ApiErrorPayload>(text);
    const error = apiErrorFromPayload(response.status, payload);
    const rejectedToken =
      response.status === 401 || (response.status === 403 && !payload?.code);

    if (auth && retryOnUnauthorized && !hasRetried && rejectedToken) {
      await refreshSession();
      return executeRequest<T>(path, options, true);
    }
    throw error;
  }

  if (!text) return undefined as T;
  const parsed = parseJsonSafely<T>(text);
  if (parsed === null) throw invalidResponseError(response.status);
  return parsed;
}

/**
 * Performs a typed JSON request against the backend API.
 * - Attaches `Authorization: Bearer` when `auth` is true (default)
 * - Uses a timeout and supports caller cancellation via `signal`
 * - Normalizes errors into `ApiError`
 * - On an auth rejection refreshes once (single-flight) and retries once
 */
export function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return executeRequest<T>(path, options, false);
}

/** Convenience wrapper for public endpoints (no Bearer, no refresh attempt). */
export function publicRequest<T>(path: string, options: Omit<RequestOptions, 'auth'> = {}): Promise<T> {
  return apiRequest<T>(path, { ...options, auth: false, retryOnUnauthorized: false });
}
