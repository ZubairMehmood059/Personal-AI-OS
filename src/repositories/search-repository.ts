import { searchGlobal } from '@/api/search';
import type { SearchResponseDto } from '@/api/contracts';
import { MODULE_BY_ID, type ModuleId } from '@/data/mock-data';
import type { SearchModuleFilter } from '@/lib/search';
import { asNumber, asString } from '@/repositories/helpers';

export const SEARCH_PAGE_SIZE = 20;

export interface SearchResultRecord {
  id: string;
  module: ModuleId;
  type: string;
  title: string;
  description: string;
  route: string;
}

export interface SearchPage {
  query: string;
  module: SearchModuleFilter;
  page: number;
  size: number;
  total: number;
  hasMore: boolean;
  results: SearchResultRecord[];
}

export interface SearchPageRequest {
  q: string;
  module: SearchModuleFilter;
  page: number;
  size: number;
}

export const searchQueryKeys = {
  userRoot: (userId: string) => ['search', userId] as const,
  results: (userId: string, query: string, module: SearchModuleFilter) =>
    ['search', userId, query, module] as const,
};

export function isSearchModuleId(value: unknown): value is ModuleId {
  return typeof value === 'string' && value in MODULE_BY_ID;
}

function sanitizeRoute(route: unknown, module: ModuleId, type: string, id: string): string {
  const raw = asString(route);
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  if (module === 'workspace' && type === 'document' && id) {
    return `/module/workspace?document=${encodeURIComponent(id)}`;
  }
  return MODULE_BY_ID[module].route;
}

export function mapSearchPage(
  dto: SearchResponseDto,
  expected: Pick<SearchPageRequest, 'q' | 'module' | 'page' | 'size'>,
): SearchPage {
  const rawResults = Array.isArray(dto?.results) ? dto.results : [];
  const results: SearchResultRecord[] = [];
  for (const item of rawResults) {
    if (!item || !isSearchModuleId(item.module)) continue;
    const id = asString(item.id);
    const title = asString(item.title);
    if (!id || !title) continue;
    const type = asString(item.type, 'item');
    results.push({
      id,
      module: item.module,
      type,
      title,
      description: asString(item.description),
      route: sanitizeRoute(item.route, item.module, type, id),
    });
  }
  return {
    query: asString(dto?.query, expected.q),
    module: expected.module,
    page: Math.max(0, asNumber(dto?.page, expected.page)),
    size: Math.max(1, asNumber(dto?.size, expected.size)),
    total: Math.max(0, asNumber(dto?.total, results.length)),
    hasMore: Boolean(dto?.hasMore),
    results,
  };
}

export async function fetchSearchPage(
  params: SearchPageRequest,
  signal?: AbortSignal,
): Promise<SearchPage> {
  const dto = await searchGlobal(
    {
      q: params.q,
      module: params.module,
      page: params.page,
      size: params.size,
    },
    signal,
  );
  return mapSearchPage(dto, params);
}
