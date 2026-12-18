package com.personalaios.finance;
import com.personalaios.user.User;
import jakarta.persistence.*;
import java.math.BigDecimal; import java.time.Instant; import java.util.UUID;
@Entity @Table(name="finance_transactions")
public class FinanceTransaction {
 @Id @GeneratedValue private UUID id;
 @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id", nullable=false) private User user;
 @Column(nullable=false) private String title;
 @Column(nullable=false) private String category;
 @Column(nullable=false, precision=14, scale=2) private BigDecimal amount = BigDecimal.ZERO;
 @Column(nullable=false) private String type;
 @Column(name="date_label", nullable=false) private String dateLabel;
 @Column(name="created_at", nullable=false) private Instant createdAt;
 @Column(name="updated_at", nullable=false) private Instant updatedAt;
 @PrePersist void p(){ var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n; }
 @PreUpdate void u(){ updatedAt=Instant.now(); }
 public UUID getId(){return id;} public void setId(UUID id){this.id=id;} public User getUser(){return user;} public void setUser(User user){this.user=user;}
 public String getTitle(){return title;} public void setTitle(String title){this.title=title;}
 public String getCategory(){return category;} public void setCategory(String category){this.category=category;}
 public BigDecimal getAmount(){return amount;} public void setAmount(BigDecimal amount){this.amount=amount;}
 public String getType(){return type;} public void setType(String type){this.type=type;}
 public String getDateLabel(){return dateLabel;} public void setDateLabel(String dateLabel){this.dateLabel=dateLabel;}
}
