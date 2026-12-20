import type { ModuleId } from '@/data/mock-data';

/**
 * Module filters supported by the backend `/api/v1/search` endpoint.
 * Search results themselves always come from the backend (no local index).
 */
export type SearchModuleFilter = 'all' | ModuleId;

export const SEARCH_MODULE_FILTERS: { value: SearchModuleFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'assistant', label: 'M1' },
  { value: 'finance', label: 'M2' },
  { value: 'productivity', label: 'M3' },
  { value: 'study', label: 'M4' },
  { value: 'career', label: 'M5' },
  { value: 'workspace', label: 'M6' },
  { value: 'automation', label: 'M7' },
];
