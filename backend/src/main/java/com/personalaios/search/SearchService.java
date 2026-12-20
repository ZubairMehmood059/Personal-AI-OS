package com.personalaios.search;

import com.personalaios.common.ApiException;
import com.personalaios.search.SearchDtos.SearchResponse;
import com.personalaios.search.SearchDtos.SearchResultResponse;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * User-scoped cross-module search backed by PostgreSQL. Every branch explicitly
 * filters on user_id so one account can never observe another account's rows.
 */
@Service
public class SearchService {
    private static final int MAX_QUERY_LENGTH = 100;
    private static final int MAX_PAGE = 10_000;
    private static final int MIN_SIZE = 1;
    private static final int MAX_SIZE = 50;

    private static final Set<String> SUPPORTED_MODULES = Set.of(
            "assistant", "finance", "productivity", "study", "career", "workspace", "automation"
    );

    private final NamedParameterJdbcTemplate jdbc;

    public SearchService(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public SearchResponse search(UUID userId, String q, String module, int page, int size) {
        if (page < 0 || page > MAX_PAGE) {
            throw validationError("page must be between 0 and " + MAX_PAGE);
        }
        if (size < MIN_SIZE || size > MAX_SIZE) {
            throw validationError("size must be between " + MIN_SIZE + " and " + MAX_SIZE);
        }
        String rawQuery = q == null ? "" : q;
        if (rawQuery.length() > MAX_QUERY_LENGTH) {
            throw validationError("q must be at most " + MAX_QUERY_LENGTH + " characters");
        }
        String normalizedModule = normalizeModule(module);
        String query = rawQuery.trim();
        if (query.isEmpty()) {
            return new SearchResponse("", normalizedModule, page, size, 0, false, List.of());
        }

        List<Branch> branches = branches().stream()
                .filter(branch -> "all".equals(normalizedModule) || branch.module().equals(normalizedModule))
                .toList();
        String unionSql = branches.stream().map(Branch::sql).collect(Collectors.joining("\nUNION ALL\n"));

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("userId", userId)
                .addValue("q", query);

        Long countResult = jdbc.queryForObject(
                "SELECT COUNT(*) FROM (\n" + unionSql + "\n) AS matches",
                params,
                Long.class
        );
        long total = countResult == null ? 0L : countResult;
        int offset = page * size;
        if (total == 0L || offset >= total) {
            return new SearchResponse(query, normalizedModule, page, size, total, false, List.of());
        }

        String pageSql = """
                SELECT id::text AS id, module, type, title, description, route_key
                FROM (
                %s
                ) AS matches
                ORDER BY
                  CASE
                    WHEN LOWER(title) = LOWER(:q) THEN 0
                    WHEN LEFT(LOWER(title), LENGTH(:q)) = LOWER(:q) THEN 1
                    WHEN STRPOS(LOWER(title), LOWER(:q)) > 0 THEN 2
                    ELSE 3
                  END,
                  module_order,
                  updated_at DESC,
                  id ASC
                LIMIT :size OFFSET :offset
                """.formatted(unionSql);
        params.addValue("size", size).addValue("offset", offset);

        List<SearchResultResponse> results = jdbc.query(pageSql, params, (rs, rowNum) -> {
            String id = rs.getString("id");
            String resultModule = rs.getString("module");
            String type = rs.getString("type");
            return new SearchResultResponse(
                    id,
                    resultModule,
                    type,
                    rs.getString("title"),
                    rs.getString("description"),
                    routeFor(resultModule, type, id, rs.getString("route_key"))
            );
        });
        boolean hasMore = (long) offset + results.size() < total;
        return new SearchResponse(query, normalizedModule, page, size, total, hasMore, results);
    }

    private String normalizeModule(String module) {
        String normalized = module == null ? "" : module.trim().toLowerCase(Locale.ROOT);
        if (normalized.isEmpty() || "all".equals(normalized)) {
            return "all";
        }
        if (!SUPPORTED_MODULES.contains(normalized)) {
            throw validationError("Unsupported module filter");
        }
        return normalized;
    }

    private ApiException validationError(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", message);
    }

    private String routeFor(String module, String type, String id, String routeKey) {
        return switch (module) {
            case "assistant" -> "/assistant";
            case "finance" -> "/module/finance";
            case "productivity" -> "/module/productivity";
            case "study" -> "course".equals(type)
                    ? "/module/study?course=" + encodeQueryValue(routeKey)
                    : "/module/study";
            case "career" -> "/module/career";
            case "workspace" -> "/module/workspace?document=" + encodeQueryValue(id);
            case "automation" -> "/module/automation";
            default -> "/";
        };
    }

    private String encodeQueryValue(String value) {
        if (value == null) return "";
        return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private record Branch(String module, String sql) {}

    private List<Branch> branches() {
        return List.of(
                new Branch("assistant", """
                        SELECT t.id,
                               'assistant'::text AS module,
                               'thread'::text AS type,
                               t.title::text AS title,
                               'Thread' || CASE WHEN t.updated_label <> '' THEN ' · ' || t.updated_label ELSE '' END AS description,
                               NULL::text AS route_key,
                               t.updated_at,
                               1 AS module_order
                        FROM assistant_threads t
                        WHERE t.user_id = :userId
                          AND STRPOS(LOWER(t.title), LOWER(:q)) > 0
                        """),
                new Branch("finance", """
                        SELECT a.id,
                               'finance'::text AS module,
                               'account'::text AS type,
                               a.name::text AS title,
                               'Account · ' || a.kind AS description,
                               NULL::text AS route_key,
                               a.updated_at,
                               2 AS module_order
                        FROM finance_accounts a
                        WHERE a.user_id = :userId
                          AND (STRPOS(LOWER(a.name), LOWER(:q)) > 0
                               OR STRPOS(LOWER(a.kind), LOWER(:q)) > 0)
                        """),
                new Branch("finance", """
                        SELECT b.id,
                               'finance'::text AS module,
                               'budget'::text AS type,
                               b.category::text AS title,
                               'Budget · $' || to_char(b.spent, 'FM999,999,990.00') || ' of $' || to_char(b.limit_amount, 'FM999,999,990.00') AS description,
                               NULL::text AS route_key,
                               b.updated_at,
                               2 AS module_order
                        FROM finance_budgets b
                        WHERE b.user_id = :userId
                          AND STRPOS(LOWER(b.category), LOWER(:q)) > 0
                        """),
                new Branch("finance", """
                        SELECT g.id,
                               'finance'::text AS module,
                               'goal'::text AS type,
                               g.name::text AS title,
                               'Savings goal · $' || to_char(g.saved, 'FM999,999,990.00') || ' of $' || to_char(g.target, 'FM999,999,990.00') AS description,
                               NULL::text AS route_key,
                               g.updated_at,
                               2 AS module_order
                        FROM finance_goals g
                        WHERE g.user_id = :userId
                          AND STRPOS(LOWER(g.name), LOWER(:q)) > 0
                        """),
                new Branch("finance", """
                        SELECT t.id,
                               'finance'::text AS module,
                               'transaction'::text AS type,
                               t.title::text AS title,
                               'Transaction · ' || INITCAP(t.type) || ' · ' || t.category || ' · $' || to_char(t.amount, 'FM999,999,990.00') AS description,
                               NULL::text AS route_key,
                               t.updated_at,
                               2 AS module_order
                        FROM finance_transactions t
                        WHERE t.user_id = :userId
                          AND (STRPOS(LOWER(t.title), LOWER(:q)) > 0
                               OR STRPOS(LOWER(t.category), LOWER(:q)) > 0
                               OR STRPOS(LOWER(t.type), LOWER(:q)) > 0
                               OR STRPOS(LOWER(t.date_label), LOWER(:q)) > 0)
                        """),
                new Branch("productivity", """
                        SELECT t.id,
                               'productivity'::text AS module,
                               'task'::text AS type,
                               t.title::text AS title,
                               'Task · ' || t.priority || ' · ' || t.due_label || ' ' || t.time_label || CASE WHEN t.completed THEN ' · Done' ELSE '' END AS description,
                               NULL::text AS route_key,
                               t.updated_at,
                               3 AS module_order
                        FROM productivity_tasks t
                        WHERE t.user_id = :userId
                          AND (STRPOS(LOWER(t.title), LOWER(:q)) > 0
                               OR STRPOS(LOWER(COALESCE(t.course_code, '')), LOWER(:q)) > 0
                               OR STRPOS(LOWER(t.due_label), LOWER(:q)) > 0
                               OR STRPOS(LOWER(t.priority), LOWER(:q)) > 0)
                        """),
                new Branch("productivity", """
                        SELECT s.id,
                               'productivity'::text AS module,
                               s.kind::text AS type,
                               s.title::text AS title,
                               CASE s.kind
                                 WHEN 'reminder' THEN 'Reminder'
                                 WHEN 'routine' THEN 'Routine'
                                 WHEN 'note' THEN 'Note'
                                 WHEN 'goal' THEN 'Personal goal'
                                 ELSE 'Item'
                               END || CASE WHEN s.meta <> '' THEN ' · ' || s.meta ELSE '' END AS description,
                               NULL::text AS route_key,
                               s.updated_at,
                               3 AS module_order
                        FROM productivity_simple_items s
                        WHERE s.user_id = :userId
                          AND s.kind IN ('reminder', 'routine', 'note', 'goal')
                          AND (STRPOS(LOWER(s.title), LOWER(:q)) > 0
                               OR STRPOS(LOWER(s.meta), LOWER(:q)) > 0)
                        """),
                new Branch("study", """
                        SELECT c.id,
                               'study'::text AS module,
                               'course'::text AS type,
                               (c.code || ' — ' || c.title)::text AS title,
                               'Course · ' || c.credits || ' credits' || CASE WHEN c.grade <> '' THEN ' · ' || c.grade ELSE '' END AS description,
                               c.code::text AS route_key,
                               c.updated_at,
                               4 AS module_order
                        FROM study_courses c
                        WHERE c.user_id = :userId
                          AND (STRPOS(LOWER(c.code), LOWER(:q)) > 0
                               OR STRPOS(LOWER(c.title), LOWER(:q)) > 0
                               OR STRPOS(LOWER(c.professor), LOWER(:q)) > 0
                               OR STRPOS(LOWER(c.schedule), LOWER(:q)) > 0
                               OR STRPOS(LOWER(c.room), LOWER(:q)) > 0)
                        """),
                new Branch("study", """
                        SELECT a.id,
                               'study'::text AS module,
                               'assignment'::text AS type,
                               a.title::text AS title,
                               'Assignment · ' || a.course_code || ' · ' || a.due_label AS description,
                               NULL::text AS route_key,
                               a.updated_at,
                               4 AS module_order
                        FROM study_assignments a
                        WHERE a.user_id = :userId
                          AND (STRPOS(LOWER(a.title), LOWER(:q)) > 0
                               OR STRPOS(LOWER(a.course_code), LOWER(:q)) > 0
                               OR STRPOS(LOWER(a.due_label), LOWER(:q)) > 0)
                        """),
                new Branch("study", """
                        SELECT e.id,
                               'study'::text AS module,
                               'exam'::text AS type,
                               (e.course_code || ' ' || e.title)::text AS title,
                               'Exam · ' || e.date_label || CASE WHEN e.room <> '' THEN ' · ' || e.room ELSE '' END AS description,
                               NULL::text AS route_key,
                               e.updated_at,
                               4 AS module_order
                        FROM study_exams e
                        WHERE e.user_id = :userId
                          AND (STRPOS(LOWER(e.title), LOWER(:q)) > 0
                               OR STRPOS(LOWER(e.course_code), LOWER(:q)) > 0
                               OR STRPOS(LOWER(e.date_label), LOWER(:q)) > 0
                               OR STRPOS(LOWER(e.room), LOWER(:q)) > 0)
                        """),
                new Branch("study", """
                        SELECT b.id,
                               'study'::text AS module,
                               'study_block'::text AS type,
                               b.title::text AS title,
                               'Study block · ' || b.course_code || ' · ' || b.day_label || ' ' || b.time_label AS description,
                               NULL::text AS route_key,
                               b.updated_at,
                               4 AS module_order
                        FROM study_blocks b
                        WHERE b.user_id = :userId
                          AND (STRPOS(LOWER(b.title), LOWER(:q)) > 0
                               OR STRPOS(LOWER(b.course_code), LOWER(:q)) > 0
                               OR STRPOS(LOWER(b.day_label), LOWER(:q)) > 0)
                        """),
                new Branch("career", """
                        SELECT g.id,
                               'career'::text AS module,
                               'goal'::text AS type,
                               g.title::text AS title,
                               'Career goal'
                                 || CASE WHEN g.horizon <> '' THEN ' · ' || g.horizon ELSE '' END
                                 || CASE WHEN g.focus <> '' THEN ' · ' || g.focus ELSE '' END AS description,
                               NULL::text AS route_key,
                               g.updated_at,
                               5 AS module_order
                        FROM career_goals g
                        WHERE g.user_id = :userId
                          AND (STRPOS(LOWER(g.title), LOWER(:q)) > 0
                               OR STRPOS(LOWER(g.focus), LOWER(:q)) > 0
                               OR STRPOS(LOWER(g.horizon), LOWER(:q)) > 0)
                        """),
                new Branch("career", """
                        SELECT s.id,
                               'career'::text AS module,
                               'skill'::text AS type,
                               s.name::text AS title,
                               'Skill · ' || ROUND(s.proficiency * 100) || '% proficiency' AS description,
                               NULL::text AS route_key,
                               s.updated_at,
                               5 AS module_order
                        FROM career_skills s
                        WHERE s.user_id = :userId
                          AND STRPOS(LOWER(s.name), LOWER(:q)) > 0
                        """),
                new Branch("career", """
                        SELECT m.id,
                               'career'::text AS module,
                               'milestone'::text AS type,
                               m.title::text AS title,
                               'Roadmap milestone · ' || CASE WHEN m.done THEN 'Done' ELSE 'Open' END AS description,
                               NULL::text AS route_key,
                               m.updated_at,
                               5 AS module_order
                        FROM career_milestones m
                        WHERE m.user_id = :userId
                          AND STRPOS(LOWER(m.title), LOWER(:q)) > 0
                        """),
                new Branch("career", """
                        SELECT p.id,
                               'career'::text AS module,
                               'project'::text AS type,
                               p.name::text AS title,
                               'Project' || CASE WHEN p.stack <> '' THEN ' · ' || p.stack ELSE '' END AS description,
                               NULL::text AS route_key,
                               p.updated_at,
                               5 AS module_order
                        FROM career_projects p
                        WHERE p.user_id = :userId
                          AND (STRPOS(LOWER(p.name), LOWER(:q)) > 0
                               OR STRPOS(LOWER(p.stack), LOWER(:q)) > 0
                               OR STRPOS(LOWER(p.summary), LOWER(:q)) > 0)
                        """),
                new Branch("career", """
                        SELECT a.id,
                               'career'::text AS module,
                               'application'::text AS type,
                               (a.role || ' — ' || a.company)::text AS title,
                               'Application · ' || a.status || CASE WHEN a.next_step <> '' THEN ' · ' || a.next_step ELSE '' END AS description,
                               NULL::text AS route_key,
                               a.updated_at,
                               5 AS module_order
                        FROM career_applications a
                        WHERE a.user_id = :userId
                          AND (STRPOS(LOWER(a.role), LOWER(:q)) > 0
                               OR STRPOS(LOWER(a.company), LOWER(:q)) > 0
                               OR STRPOS(LOWER(a.status), LOWER(:q)) > 0
                               OR STRPOS(LOWER(a.next_step), LOWER(:q)) > 0)
                        """),
                new Branch("workspace", """
                        SELECT d.id,
                               'workspace'::text AS module,
                               'document'::text AS type,
                               d.title::text AS title,
                               'Document · ' || d.category || CASE WHEN f.name IS NOT NULL THEN ' · ' || f.name ELSE '' END AS description,
                               NULL::text AS route_key,
                               d.updated_at,
                               6 AS module_order
                        FROM workspace_documents d
                        LEFT JOIN workspace_folders f ON f.id = d.folder_id AND f.user_id = d.user_id
                        WHERE d.user_id = :userId
                          AND (STRPOS(LOWER(d.title), LOWER(:q)) > 0
                               OR STRPOS(LOWER(COALESCE(d.file_name, '')), LOWER(:q)) > 0
                               OR STRPOS(LOWER(d.summary), LOWER(:q)) > 0
                               OR STRPOS(LOWER(COALESCE(f.name, '')), LOWER(:q)) > 0)
                        """),
                new Branch("automation", """
                        SELECT w.id,
                               'automation'::text AS module,
                               'workflow'::text AS type,
                               w.name::text AS title,
                               'Automation · ' || CASE WHEN w.enabled THEN 'Active' ELSE 'Paused' END AS description,
                               NULL::text AS route_key,
                               w.updated_at,
                               7 AS module_order
                        FROM automation_workflows w
                        WHERE w.user_id = :userId
                          AND (STRPOS(LOWER(w.name), LOWER(:q)) > 0
                               OR STRPOS(LOWER(w.trigger_text), LOWER(:q)) > 0
                               OR STRPOS(LOWER(w.condition_text), LOWER(:q)) > 0
                               OR STRPOS(LOWER(w.action_text), LOWER(:q)) > 0)
                        """)
        );
    }
}
