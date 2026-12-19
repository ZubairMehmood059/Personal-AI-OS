import { apiRequest } from '@/api/client';
import type { DashboardSummaryDto, SearchResponseDto } from '@/api/contracts';

export function fetchDashboardSummary(): Promise<DashboardSummaryDto> {
  return apiRequest<DashboardSummaryDto>('/dashboard/summary');
}

export function searchWorkspace(query: string): Promise<SearchResponseDto> {
  return apiRequest<SearchResponseDto>(`/search?q=${encodeURIComponent(query)}`);
}
