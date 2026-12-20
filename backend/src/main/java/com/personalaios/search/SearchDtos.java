package com.personalaios.search;

import java.util.List;

public class SearchDtos {
    public record SearchResultResponse(
            String id,
            String module,
            String type,
            String title,
            String description,
            String route
    ) {}

    public record SearchResponse(
            String query,
            String module,
            int page,
            int size,
            long total,
            boolean hasMore,
            List<SearchResultResponse> results
    ) {}
}
