package com.personalaios.finance;
import com.personalaios.user.User;
import jakarta.persistence.*;
import java.math.BigDecimal; import java.time.Instant; import java.util.UUID;
@Entity @Table(name="finance_budgets")
public class FinanceBudget {
 @Id @GeneratedValue private UUID id;
 @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id", nullable=false) private User user;
 @Column(nullable=false) private String category;
 @Column(nullable=false, precision=14, scale=2) private BigDecimal spent = BigDecimal.ZERO;
 @Column(name="limit_amount", nullable=false, precision=14, scale=2) private BigDecimal limitAmount = BigDecimal.ZERO;
 @Column(name="created_at", nullable=false) private Instant createdAt;
 @Column(name="updated_at", nullable=false) private Instant updatedAt;
 @PrePersist void p(){ var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n; }
 @PreUpdate void u(){ updatedAt=Instant.now(); }
 public UUID getId(){return id;} public void setId(UUID id){this.id=id;} public User getUser(){return user;} public void setUser(User user){this.user=user;}
 public String getCategory(){return category;} public void setCategory(String category){this.category=category;}
 public BigDecimal getSpent(){return spent;} public void setSpent(BigDecimal spent){this.spent=spent;}
 public BigDecimal getLimitAmount(){return limitAmount;} public void setLimitAmount(BigDecimal limitAmount){this.limitAmount=limitAmount;}
}
