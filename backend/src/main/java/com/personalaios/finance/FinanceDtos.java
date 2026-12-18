package com.personalaios.finance;
import jakarta.validation.constraints.*; import java.math.BigDecimal; import java.util.List;

public class FinanceDtos {
 public record AccountRequest(@NotBlank String name, @NotBlank String kind, @NotNull BigDecimal balance) {}
 public record AccountResponse(String id, String name, String kind, BigDecimal balance) {}
 public record BudgetRequest(@NotBlank String category, @NotNull BigDecimal spent, @NotNull BigDecimal limit) {}
 public record BudgetResponse(String id, String category, BigDecimal spent, BigDecimal limit) {}
 public record GoalRequest(@NotBlank String name, @NotNull BigDecimal saved, @NotNull BigDecimal target) {}
 public record GoalResponse(String id, String name, BigDecimal saved, BigDecimal target) {}
 public record TxRequest(@NotBlank String title, @NotBlank String category, @NotNull BigDecimal amount, @NotBlank String type, @NotBlank String dateLabel) {}
 public record TxResponse(String id, String title, String category, BigDecimal amount, String type, String dateLabel) {}
 public record FinanceSnapshot(List<AccountResponse> accounts, List<BudgetResponse> budgets, List<GoalResponse> goals, List<TxResponse> transactions) {}
}
