import axios, { AxiosResponse } from 'axios';

// Contract tests talk to legacy-api and new-api *directly*, never through
// migration-gateway - the whole point is to prove new-api is safe to route
// to *before* routing.yml is changed, so the gateway can't be part of the
// setup being validated yet.
const LEGACY_API_URL = process.env.LEGACY_API_URL ?? 'http://localhost:8081';
const NEW_API_URL = process.env.NEW_API_URL ?? 'http://localhost:8083';

export type System = 'legacy' | 'new';

const baseUrls: Record<System, string> = {
  legacy: LEGACY_API_URL,
  new: NEW_API_URL,
};

export interface ApiResponse<T = unknown> {
  status: number;
  data: T;
}

async function request<T = unknown>(
  system: System,
  method: 'get' | 'post' | 'put' | 'delete',
  path: string,
  body?: unknown,
): Promise<ApiResponse<T>> {
  const response: AxiosResponse<T> = await axios.request<T>({
    method,
    url: baseUrls[system] + path,
    data: body,
    // Every status code is a valid contract-test outcome (404, 409,
    // 422...) - axios must not throw for non-2xx so we can assert on it.
    validateStatus: () => true,
  });
  return { status: response.status, data: response.data };
}

export const api = {
  get: <T = unknown>(system: System, path: string) =>
    request<T>(system, 'get', path),
  post: <T = unknown>(system: System, path: string, body?: unknown) =>
    request<T>(system, 'post', path, body),
  put: <T = unknown>(system: System, path: string, body?: unknown) =>
    request<T>(system, 'put', path, body),
  delete: <T = unknown>(system: System, path: string) =>
    request<T>(system, 'delete', path),
};

export const SYSTEMS: System[] = ['legacy', 'new'];
