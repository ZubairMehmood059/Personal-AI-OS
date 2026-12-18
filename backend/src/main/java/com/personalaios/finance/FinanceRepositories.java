package com.personalaios.finance;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List; import java.util.Optional; import java.util.UUID;
interface FinanceAccountRepository extends JpaRepository<FinanceAccount, UUID> {
 List<FinanceAccount> findAllByUserIdOrderByCreatedAtAsc(UUID userId);
 Optional<FinanceAccount> findByIdAndUserId(UUID id, UUID userId);
}
interface FinanceBudgetRepository extends JpaRepository<FinanceBudget, UUID> {
 List<FinanceBudget> findAllByUserIdOrderByCreatedAtAsc(UUID userId);
 Optional<FinanceBudget> findByIdAndUserId(UUID id, UUID userId);
}
interface FinanceGoalRepository extends JpaRepository<FinanceGoal, UUID> {
 List<FinanceGoal> findAllByUserIdOrderByCreatedAtAsc(UUID userId);
 Optional<FinanceGoal> findByIdAndUserId(UUID id, UUID userId);
}
interface FinanceTransactionRepository extends JpaRepository<FinanceTransaction, UUID> {
 List<FinanceTransaction> findAllByUserIdOrderByCreatedAtDesc(UUID userId);
 Optional<FinanceTransaction> findByIdAndUserId(UUID id, UUID userId);
}
