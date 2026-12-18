package com.personalaios.productivity;
import com.personalaios.common.ApiException; import com.personalaios.productivity.ProductivityDtos.*; import com.personalaios.user.*; import org.springframework.http.HttpStatus; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional;
import java.util.*; 
@Service
public class ProductivityService {
 private final UserRepository users; private final ProductivityTaskRepository tasks; private final ProductivitySimpleRepository simples;
 public ProductivityService(UserRepository users, ProductivityTaskRepository tasks, ProductivitySimpleRepository simples){this.users=users; this.tasks=tasks; this.simples=simples;}
 private User user(UUID id){return users.findById(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"USER_NOT_FOUND","User not found"));}
 private ProductivityTask task(UUID uid, UUID id){return tasks.findByIdAndUserId(id,uid).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND","Task not found"));}
 private ProductivitySimpleItem simple(UUID uid, UUID id, String kind){ ProductivitySimpleItem i=simples.findByIdAndUserId(id,uid).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND","Item not found")); if(!kind.equals(i.getKind())) throw new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND","Item not found"); return i; }
 private TaskResponse toTask(ProductivityTask t){return new TaskResponse(t.getId().toString(),t.getTitle(),t.getDueLabel(),t.getTimeLabel(),t.getPriority(),t.isCompleted(),t.getCourseCode());}
 private SimpleResponse toSimple(ProductivitySimpleItem i){return new SimpleResponse(i.getId().toString(),i.getTitle(),i.getMeta());}
 @Transactional(readOnly=true) public Snapshot snapshot(UUID uid){ return new Snapshot(tasks.findAllByUserIdOrderByCreatedAtDesc(uid).stream().map(this::toTask).toList(), list(uid,"reminder"), list(uid,"routine"), list(uid,"note"), list(uid,"goal")); }
 private List<SimpleResponse> list(UUID uid,String kind){ return simples.findAllByUserIdAndKindOrderByCreatedAtDesc(uid,kind).stream().map(this::toSimple).toList(); }
 @Transactional public TaskResponse createTask(UUID uid, TaskRequest r){ ProductivityTask t=new ProductivityTask(); t.setUser(user(uid)); apply(t,r); tasks.save(t); return toTask(t); }
 @Transactional public TaskResponse updateTask(UUID uid, UUID id, TaskRequest r){ ProductivityTask t=task(uid,id); apply(t,r); return toTask(t); }
 @Transactional public void deleteTask(UUID uid, UUID id){ tasks.delete(task(uid,id)); }
 private void apply(ProductivityTask t, TaskRequest r){ t.setTitle(r.title().trim()); t.setDueLabel(r.dueLabel()); t.setTimeLabel(r.time()); t.setPriority(r.priority()); t.setCompleted(r.completed()); t.setCourseCode(r.courseCode()); }
 @Transactional public SimpleResponse createSimple(UUID uid,String kind, SimpleRequest r){ ProductivitySimpleItem i=new ProductivitySimpleItem(); i.setUser(user(uid)); i.setKind(kind); i.setTitle(r.title().trim()); i.setMeta(r.meta()==null?"":r.meta()); simples.save(i); return toSimple(i); }
 @Transactional public SimpleResponse updateSimple(UUID uid,String kind, UUID id, SimpleRequest r){ ProductivitySimpleItem i=simple(uid,id,kind); i.setTitle(r.title().trim()); i.setMeta(r.meta()==null?"":r.meta()); return toSimple(i); }
 @Transactional public void deleteSimple(UUID uid,String kind, UUID id){ simples.delete(simple(uid,id,kind)); }
}
