import { apiRequest } from '@/api/client';
import type { DashboardSummaryDto, SearchResponseDto } from '@/api/contracts';
import { searchGlobal } from '@/api/search';

export function fetchDashboardSummary(): Promise<DashboardSummaryDto> {
  return apiRequest<DashboardSummaryDto>('/dashboard/summary');
}

export function searchWorkspace(query: string): Promise<SearchResponseDto> {
  // Legacy helper name kept for compatibility; `/search` is the unified,
  // paginated cross-module backend search endpoint.
  return searchGlobal({ q: query });
}
