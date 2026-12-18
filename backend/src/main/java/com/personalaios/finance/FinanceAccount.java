package com.personalaios.finance;
import com.personalaios.user.User;
import jakarta.persistence.*;
import java.math.BigDecimal; import java.time.Instant; import java.util.UUID;
@Entity @Table(name="finance_accounts")
public class FinanceAccount {
 @Id @GeneratedValue private UUID id;
 @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id", nullable=false) private User user;
 @Column(nullable=false) private String name;
 @Column(nullable=false) private String kind;
 @Column(nullable=false, precision=14, scale=2) private BigDecimal balance = BigDecimal.ZERO;
 @Column(name="created_at", nullable=false) private Instant createdAt;
 @Column(name="updated_at", nullable=false) private Instant updatedAt;
 @PrePersist void p(){ var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n; }
 @PreUpdate void u(){ updatedAt=Instant.now(); }
 public UUID getId(){return id;} public void setId(UUID id){this.id=id;} public User getUser(){return user;} public void setUser(User user){this.user=user;}
 public String getName(){return name;} public void setName(String name){this.name=name;}
 public String getKind(){return kind;} public void setKind(String kind){this.kind=kind;}
 public BigDecimal getBalance(){return balance;} public void setBalance(BigDecimal balance){this.balance=balance;}
}
