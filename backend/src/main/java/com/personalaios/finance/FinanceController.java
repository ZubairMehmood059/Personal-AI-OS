package com.personalaios.finance;
import com.personalaios.auth.CurrentUser; import com.personalaios.finance.FinanceDtos.*;
import jakarta.validation.Valid; import org.springframework.http.HttpStatus; import org.springframework.security.core.annotation.AuthenticationPrincipal; import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController @RequestMapping("/api/v1/finance")
public class FinanceController {
 private final FinanceService service;
 public FinanceController(FinanceService service){ this.service=service; }

 @GetMapping public FinanceSnapshot snapshot(@AuthenticationPrincipal CurrentUser u){ return service.snapshot(u.id()); }

 @PostMapping("/accounts") @ResponseStatus(HttpStatus.CREATED) public AccountResponse createAccount(@AuthenticationPrincipal CurrentUser u, @Valid @RequestBody AccountRequest r){ return service.createAccount(u.id(), r); }
 @PutMapping("/accounts/{id}") public AccountResponse updateAccount(@AuthenticationPrincipal CurrentUser u, @PathVariable UUID id, @Valid @RequestBody AccountRequest r){ return service.updateAccount(u.id(), id, r); }
 @DeleteMapping("/accounts/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteAccount(@AuthenticationPrincipal CurrentUser u, @PathVariable UUID id){ service.deleteAccount(u.id(), id); }

 @PostMapping("/budgets") @ResponseStatus(HttpStatus.CREATED) public BudgetResponse createBudget(@AuthenticationPrincipal CurrentUser u, @Valid @RequestBody BudgetRequest r){ return service.createBudget(u.id(), r); }
 @PutMapping("/budgets/{id}") public BudgetResponse updateBudget(@AuthenticationPrincipal CurrentUser u, @PathVariable UUID id, @Valid @RequestBody BudgetRequest r){ return service.updateBudget(u.id(), id, r); }
 @DeleteMapping("/budgets/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteBudget(@AuthenticationPrincipal CurrentUser u, @PathVariable UUID id){ service.deleteBudget(u.id(), id); }

 @PostMapping("/goals") @ResponseStatus(HttpStatus.CREATED) public GoalResponse createGoal(@AuthenticationPrincipal CurrentUser u, @Valid @RequestBody GoalRequest r){ return service.createGoal(u.id(), r); }
 @PutMapping("/goals/{id}") public GoalResponse updateGoal(@AuthenticationPrincipal CurrentUser u, @PathVariable UUID id, @Valid @RequestBody GoalRequest r){ return service.updateGoal(u.id(), id, r); }
 @DeleteMapping("/goals/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteGoal(@AuthenticationPrincipal CurrentUser u, @PathVariable UUID id){ service.deleteGoal(u.id(), id); }

 @PostMapping("/transactions") @ResponseStatus(HttpStatus.CREATED) public TxResponse createTx(@AuthenticationPrincipal CurrentUser u, @Valid @RequestBody TxRequest r){ return service.createTx(u.id(), r); }
 @PutMapping("/transactions/{id}") public TxResponse updateTx(@AuthenticationPrincipal CurrentUser u, @PathVariable UUID id, @Valid @RequestBody TxRequest r){ return service.updateTx(u.id(), id, r); }
 @DeleteMapping("/transactions/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteTx(@AuthenticationPrincipal CurrentUser u, @PathVariable UUID id){ service.deleteTx(u.id(), id); }
}
