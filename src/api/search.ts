import { apiRequest } from '@/api/client';
import type { SearchResponseDto } from '@/api/contracts';

export interface GlobalSearchRequest {
  q: string;
  module?: string;
  page?: number;
  size?: number;
}

export function searchGlobal(
  params: GlobalSearchRequest,
  signal?: AbortSignal,
): Promise<SearchResponseDto> {
  const query: string[] = [`q=${encodeURIComponent(params.q)}`];
  if (params.module && params.module !== 'all') {
    query.push(`module=${encodeURIComponent(params.module)}`);
  }
  if (typeof params.page === 'number') {
    query.push(`page=${encodeURIComponent(String(params.page))}`);
  }
  if (typeof params.size === 'number') {
    query.push(`size=${encodeURIComponent(String(params.size))}`);
  }
  return apiRequest<SearchResponseDto>(`/search?${query.join('&')}`, { signal });
}
