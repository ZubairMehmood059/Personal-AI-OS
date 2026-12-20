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

export interface UploadFileInput {
  uri: string;
  name: string;
  type?: string | null;
  /** Web document picker may provide a File/Blob. */
  webFile?: Blob | null;
}

export interface UploadOptions {
  fieldName?: string;
  file: UploadFileInput;
  fields?: Record<string, string | undefined | null>;
  auth?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
  onProgress?: (progress: { loaded: number; total?: number; fraction?: number }) => void;
  retryOnUnauthorized?: boolean;
}

export interface BinaryResponse {
  bytes: ArrayBuffer;
  status: number;
  headers: Headers;
  fileName?: string;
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

function filenameFromContentDisposition(value: string | null): string | undefined {
  if (!value) return undefined;
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(value);
  if (utf8?.[1]) {
    try {
      return decodeURIComponent(utf8[1].replace(/"/g, '').trim());
    } catch {
      return utf8[1].replace(/"/g, '').trim();
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(value);
  return plain?.[1]?.trim() || undefined;
}

function shouldRetryAuth(status: number, payload: ApiErrorPayload | null, options: { auth: boolean; retryOnUnauthorized: boolean; hasRetried: boolean }): boolean {
  const rejectedToken = status === 401 || (status === 403 && !payload?.code);
  return options.auth && options.retryOnUnauthorized && !options.hasRetried && rejectedToken;
}

export async function downloadBinary(
  path: string,
  options: { auth?: boolean; timeoutMs?: number; signal?: AbortSignal; retryOnUnauthorized?: boolean } = {},
  hasRetried = false,
): Promise<BinaryResponse> {
  const {
    auth = true,
    timeoutMs = getApiTimeoutMs(),
    signal,
    retryOnUnauthorized = true,
  } = options;

  const accessToken = auth ? authBridge?.getAccessToken() ?? null : null;
  const headers: Record<string, string> = { Accept: '*/*' };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const response = await performFetch(buildUrl(path), { method: 'GET', headers }, timeoutMs, signal);
  const contentType = response.headers.get('content-type') ?? '';

  if (!response.ok) {
    const text = contentType.includes('application/json') ? await response.text().catch(() => '') : '';
    const payload = parseJsonSafely<ApiErrorPayload>(text);
    const error = apiErrorFromPayload(response.status, payload);
    if (shouldRetryAuth(response.status, payload, { auth, retryOnUnauthorized, hasRetried })) {
      await refreshSession();
      return downloadBinary(path, options, true);
    }
    throw error;
  }

  const bytes = await response.arrayBuffer();
  return {
    bytes,
    status: response.status,
    headers: response.headers,
    fileName: filenameFromContentDisposition(response.headers.get('content-disposition')),
  };
}

export function uploadMultipart<T>(
  path: string,
  options: UploadOptions,
  hasRetried = false,
): Promise<T> {
  const {
    fieldName = 'file',
    file,
    fields = {},
    auth = true,
    timeoutMs = getApiTimeoutMs(),
    signal,
    onProgress,
    retryOnUnauthorized = true,
  } = options;

  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let settled = false;
    let timedOut = false;
    let canceled = false;

    const cleanup = () => {
      if (signal) signal.removeEventListener('abort', onAbort);
    };
    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    const succeed = (value: T) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };

    const onAbort = () => {
      canceled = true;
      try {
        xhr.abort();
      } catch {
        // ignore
      }
    };

    if (signal) {
      if (signal.aborted) {
        reject(canceledError());
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    xhr.open('POST', buildUrl(path));
    xhr.timeout = timeoutMs;
    xhr.responseType = 'text';
    xhr.setRequestHeader('Accept', 'application/json');

    const accessToken = auth ? authBridge?.getAccessToken() ?? null : null;
    if (accessToken) xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);

    xhr.upload.onprogress = (event) => {
      if (!onProgress) return;
      const total = event.lengthComputable ? event.total : undefined;
      const fraction = total && total > 0 ? Math.min(1, event.loaded / total) : undefined;
      onProgress({ loaded: event.loaded, total, fraction });
    };

    xhr.onerror = () => fail(networkError());
    xhr.ontimeout = () => {
      timedOut = true;
      fail(timeoutError());
    };
    xhr.onabort = () => {
      if (timedOut) return;
      fail(canceledError());
    };
    xhr.onload = async () => {
      const status = xhr.status;
      const text = typeof xhr.response === 'string' ? xhr.response : '';
      const payload = parseJsonSafely<ApiErrorPayload>(text);

      if (status >= 200 && status < 300) {
        if (!text) {
          succeed(undefined as T);
          return;
        }
        const parsed = parseJsonSafely<T>(text);
        if (parsed === null) {
          fail(invalidResponseError(status));
          return;
        }
        succeed(parsed);
        return;
      }

      const error = apiErrorFromPayload(status, payload);
      if (shouldRetryAuth(status, payload, { auth, retryOnUnauthorized, hasRetried })) {
        try {
          await refreshSession();
          const retried = await uploadMultipart<T>(path, options, true);
          succeed(retried);
        } catch (retryError) {
          fail(retryError);
        }
        return;
      }
      fail(error);
    };

    try {
      const form = new FormData();
      for (const [key, value] of Object.entries(fields)) {
        if (value == null) continue;
        form.append(key, value);
      }

      if (file.webFile) {
        form.append(fieldName, file.webFile, file.name);
      } else {
        // React Native / Expo FormData file shape.
        form.append(
          fieldName,
          {
            uri: file.uri,
            name: file.name,
            type: file.type || 'application/octet-stream',
          } as unknown as Blob,
        );
      }

      xhr.send(form);
    } catch (error) {
      if (canceled) {
        fail(canceledError());
      } else {
        fail(networkError(error));
      }
    }
  });
}
