package com.personalaios.finance;
import com.personalaios.common.ApiException; import com.personalaios.finance.FinanceDtos.*; import com.personalaios.user.User; import com.personalaios.user.UserRepository;
import org.springframework.http.HttpStatus; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional;
import java.util.List; import java.util.UUID;

@Service
public class FinanceService {
 private final UserRepository users; private final FinanceAccountRepository accounts; private final FinanceBudgetRepository budgets; private final FinanceGoalRepository goals; private final FinanceTransactionRepository txs;
 public FinanceService(UserRepository users, FinanceAccountRepository accounts, FinanceBudgetRepository budgets, FinanceGoalRepository goals, FinanceTransactionRepository txs){ this.users=users; this.accounts=accounts; this.budgets=budgets; this.goals=goals; this.txs=txs; }

 private User user(UUID userId){ return users.findById(userId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,"USER_NOT_FOUND","User not found")); }
 private FinanceAccount account(UUID userId, UUID id){ return accounts.findByIdAndUserId(id,userId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND","Account not found")); }
 private FinanceBudget budget(UUID userId, UUID id){ return budgets.findByIdAndUserId(id,userId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND","Budget not found")); }
 private FinanceGoal goal(UUID userId, UUID id){ return goals.findByIdAndUserId(id,userId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND","Goal not found")); }
 private FinanceTransaction tx(UUID userId, UUID id){ return txs.findByIdAndUserId(id,userId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND","Transaction not found")); }

 @Transactional(readOnly=true) public FinanceSnapshot snapshot(UUID userId){
  return new FinanceSnapshot(
   accounts.findAllByUserIdOrderByCreatedAtAsc(userId).stream().map(a->new AccountResponse(a.getId().toString(),a.getName(),a.getKind(),a.getBalance())).toList(),
   budgets.findAllByUserIdOrderByCreatedAtAsc(userId).stream().map(b->new BudgetResponse(b.getId().toString(),b.getCategory(),b.getSpent(),b.getLimitAmount())).toList(),
   goals.findAllByUserIdOrderByCreatedAtAsc(userId).stream().map(g->new GoalResponse(g.getId().toString(),g.getName(),g.getSaved(),g.getTarget())).toList(),
   txs.findAllByUserIdOrderByCreatedAtDesc(userId).stream().map(t->new TxResponse(t.getId().toString(),t.getTitle(),t.getCategory(),t.getAmount(),t.getType(),t.getDateLabel())).toList()
  );
 }

 @Transactional public AccountResponse createAccount(UUID userId, AccountRequest r){ FinanceAccount a=new FinanceAccount(); a.setUser(user(userId)); a.setName(r.name().trim()); a.setKind(r.kind()); a.setBalance(r.balance()); accounts.save(a); return new AccountResponse(a.getId().toString(),a.getName(),a.getKind(),a.getBalance()); }
 @Transactional public AccountResponse updateAccount(UUID userId, UUID id, AccountRequest r){ FinanceAccount a=account(userId,id); a.setName(r.name().trim()); a.setKind(r.kind()); a.setBalance(r.balance()); return new AccountResponse(a.getId().toString(),a.getName(),a.getKind(),a.getBalance()); }
 @Transactional public void deleteAccount(UUID userId, UUID id){ accounts.delete(account(userId,id)); }

 @Transactional public BudgetResponse createBudget(UUID userId, BudgetRequest r){ FinanceBudget b=new FinanceBudget(); b.setUser(user(userId)); b.setCategory(r.category().trim()); b.setSpent(r.spent()); b.setLimitAmount(r.limit()); budgets.save(b); return new BudgetResponse(b.getId().toString(),b.getCategory(),b.getSpent(),b.getLimitAmount()); }
 @Transactional public BudgetResponse updateBudget(UUID userId, UUID id, BudgetRequest r){ FinanceBudget b=budget(userId,id); b.setCategory(r.category().trim()); b.setSpent(r.spent()); b.setLimitAmount(r.limit()); return new BudgetResponse(b.getId().toString(),b.getCategory(),b.getSpent(),b.getLimitAmount()); }
 @Transactional public void deleteBudget(UUID userId, UUID id){ budgets.delete(budget(userId,id)); }

 @Transactional public GoalResponse createGoal(UUID userId, GoalRequest r){ FinanceGoal g=new FinanceGoal(); g.setUser(user(userId)); g.setName(r.name().trim()); g.setSaved(r.saved()); g.setTarget(r.target()); goals.save(g); return new GoalResponse(g.getId().toString(),g.getName(),g.getSaved(),g.getTarget()); }
 @Transactional public GoalResponse updateGoal(UUID userId, UUID id, GoalRequest r){ FinanceGoal g=goal(userId,id); g.setName(r.name().trim()); g.setSaved(r.saved()); g.setTarget(r.target()); return new GoalResponse(g.getId().toString(),g.getName(),g.getSaved(),g.getTarget()); }
 @Transactional public void deleteGoal(UUID userId, UUID id){ goals.delete(goal(userId,id)); }

 @Transactional public TxResponse createTx(UUID userId, TxRequest r){ FinanceTransaction t=new FinanceTransaction(); t.setUser(user(userId)); applyTx(t,r); txs.save(t); return toTx(t); }
 @Transactional public TxResponse updateTx(UUID userId, UUID id, TxRequest r){ FinanceTransaction t=tx(userId,id); applyTx(t,r); return toTx(t); }
 @Transactional public void deleteTx(UUID userId, UUID id){ txs.delete(tx(userId,id)); }
 private void applyTx(FinanceTransaction t, TxRequest r){ t.setTitle(r.title().trim()); t.setCategory(r.category().trim()); t.setAmount(r.amount()); t.setType(r.type()); t.setDateLabel(r.dateLabel()); }
 private TxResponse toTx(FinanceTransaction t){ return new TxResponse(t.getId().toString(),t.getTitle(),t.getCategory(),t.getAmount(),t.getType(),t.getDateLabel()); }
}
