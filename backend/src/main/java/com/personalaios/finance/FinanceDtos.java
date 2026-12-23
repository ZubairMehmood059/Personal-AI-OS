package com.personalaios.finance;
import jakarta.validation.constraints.*; import java.math.BigDecimal; import java.util.List;

public class FinanceDtos {
 public record AccountRequest(
         @NotBlank @Size(max = 120) String name,
         @NotBlank @Size(max = 30) @Pattern(regexp = "^[A-Za-z0-9 _-]+$") String kind,
         @NotNull @DecimalMin("-999999999999.99") @DecimalMax("999999999999.99") @Digits(integer = 12, fraction = 2) BigDecimal balance) {}
 public record AccountResponse(String id, String name, String kind, BigDecimal balance) {}
 public record BudgetRequest(
         @NotBlank @Size(max = 120) String category,
         @NotNull @DecimalMin("0.00") @DecimalMax("999999999999.99") @Digits(integer = 12, fraction = 2) BigDecimal spent,
         @NotNull @DecimalMin("0.00") @DecimalMax("999999999999.99") @Digits(integer = 12, fraction = 2) BigDecimal limit) {}
 public record BudgetResponse(String id, String category, BigDecimal spent, BigDecimal limit) {}
 public record GoalRequest(
         @NotBlank @Size(max = 160) String name,
         @NotNull @DecimalMin("0.00") @DecimalMax("999999999999.99") @Digits(integer = 12, fraction = 2) BigDecimal saved,
         @NotNull @DecimalMin("0.00") @DecimalMax("999999999999.99") @Digits(integer = 12, fraction = 2) BigDecimal target) {}
 public record GoalResponse(String id, String name, BigDecimal saved, BigDecimal target) {}
 public record TxRequest(
         @NotBlank @Size(max = 200) String title,
         @NotBlank @Size(max = 120) String category,
         @NotNull @DecimalMin("-999999999999.99") @DecimalMax("999999999999.99") @Digits(integer = 12, fraction = 2) BigDecimal amount,
         @NotBlank @Size(max = 20) @Pattern(regexp = "^(income|expense)$") String type,
         @NotBlank @Size(max = 60) String dateLabel) {}
 public record TxResponse(String id, String title, String category, BigDecimal amount, String type, String dateLabel) {}
 public record FinanceSnapshot(List<AccountResponse> accounts, List<BudgetResponse> budgets, List<GoalResponse> goals, List<TxResponse> transactions) {}
}
