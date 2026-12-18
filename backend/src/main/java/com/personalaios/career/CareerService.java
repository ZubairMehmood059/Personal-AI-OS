package com.personalaios.career;
import com.personalaios.career.CareerDtos.*; import com.personalaios.common.ApiException; import com.personalaios.user.*; import org.springframework.http.HttpStatus; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional; import java.util.*; 
@Service
public class CareerService {
 private final UserRepository users; private final CareerGoalRepository goals; private final CareerSkillRepository skills; private final CareerMilestoneRepository milestones; private final CareerProjectRepository projects; private final CareerApplicationRepository apps;
 public CareerService(UserRepository users,CareerGoalRepository goals,CareerSkillRepository skills,CareerMilestoneRepository milestones,CareerProjectRepository projects,CareerApplicationRepository apps){this.users=users;this.goals=goals;this.skills=skills;this.milestones=milestones;this.projects=projects;this.apps=apps;}
 private User user(UUID id){return users.findById(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"USER_NOT_FOUND","User not found"));}
 @Transactional(readOnly=true) public CareerSnapshot snapshot(UUID uid){ return new CareerSnapshot(
  goals.findAllByUserIdOrderByCreatedAtAsc(uid).stream().map(g->new GoalResponse(g.getId().toString(),g.getTitle(),g.getFocus(),g.getHorizon(),g.getProgress())).toList(),
  skills.findAllByUserIdOrderByCreatedAtAsc(uid).stream().map(s->new SkillResponse(s.getId().toString(),s.getName(),s.getProficiency())).toList(),
  milestones.findAllByUserIdOrderByCreatedAtAsc(uid).stream().map(m->new MilestoneResponse(m.getId().toString(),m.getTitle(),m.isDone())).toList(),
  projects.findAllByUserIdOrderByCreatedAtAsc(uid).stream().map(p->new ProjectResponse(p.getId().toString(),p.getName(),p.getSummary(),p.getStack())).toList(),
  apps.findAllByUserIdOrderByCreatedAtDesc(uid).stream().map(a->new ApplicationResponse(a.getId().toString(),a.getRole(),a.getCompany(),a.getStatus(),a.getUpdatedLabel(),a.getNextStep(),a.getActivityDate())).toList()); }
 @Transactional public GoalResponse createGoal(UUID uid, GoalRequest r){ var e=new CareerGoalEntity(); e.setUser(user(uid)); e.setTitle(r.title()); e.setFocus(n(r.focus())); e.setHorizon(n(r.horizon())); e.setProgress(r.progress()); goals.save(e); return new GoalResponse(e.getId().toString(),e.getTitle(),e.getFocus(),e.getHorizon(),e.getProgress()); }
 @Transactional public GoalResponse updateGoal(UUID uid, UUID id, GoalRequest r){ var e=goals.findByIdAndUserId(id,uid).orElseThrow(()->nf("Goal not found")); e.setTitle(r.title()); e.setFocus(n(r.focus())); e.setHorizon(n(r.horizon())); e.setProgress(r.progress()); return new GoalResponse(e.getId().toString(),e.getTitle(),e.getFocus(),e.getHorizon(),e.getProgress()); }
 @Transactional public void deleteGoal(UUID uid, UUID id){ goals.delete(goals.findByIdAndUserId(id,uid).orElseThrow(()->nf("Goal not found"))); }
 @Transactional public SkillResponse createSkill(UUID uid, SkillRequest r){ var e=new CareerSkillEntity(); e.setUser(user(uid)); e.setName(r.name()); e.setProficiency(r.proficiency()); skills.save(e); return new SkillResponse(e.getId().toString(),e.getName(),e.getProficiency()); }
 @Transactional public SkillResponse updateSkill(UUID uid, UUID id, SkillRequest r){ var e=skills.findByIdAndUserId(id,uid).orElseThrow(()->nf("Skill not found")); e.setName(r.name()); e.setProficiency(r.proficiency()); return new SkillResponse(e.getId().toString(),e.getName(),e.getProficiency()); }
 @Transactional public void deleteSkill(UUID uid, UUID id){ skills.delete(skills.findByIdAndUserId(id,uid).orElseThrow(()->nf("Skill not found"))); }
 @Transactional public MilestoneResponse createMilestone(UUID uid, MilestoneRequest r){ var e=new CareerMilestoneEntity(); e.setUser(user(uid)); e.setTitle(r.title()); e.setDone(r.done()); milestones.save(e); return new MilestoneResponse(e.getId().toString(),e.getTitle(),e.isDone()); }
 @Transactional public MilestoneResponse updateMilestone(UUID uid, UUID id, MilestoneRequest r){ var e=milestones.findByIdAndUserId(id,uid).orElseThrow(()->nf("Milestone not found")); e.setTitle(r.title()); e.setDone(r.done()); return new MilestoneResponse(e.getId().toString(),e.getTitle(),e.isDone()); }
 @Transactional public void deleteMilestone(UUID uid, UUID id){ milestones.delete(milestones.findByIdAndUserId(id,uid).orElseThrow(()->nf("Milestone not found"))); }
 @Transactional public ProjectResponse createProject(UUID uid, ProjectRequest r){ var e=new CareerProjectEntity(); e.setUser(user(uid)); e.setName(r.name()); e.setSummary(n(r.summary())); e.setStack(n(r.stack())); projects.save(e); return new ProjectResponse(e.getId().toString(),e.getName(),e.getSummary(),e.getStack()); }
 @Transactional public ProjectResponse updateProject(UUID uid, UUID id, ProjectRequest r){ var e=projects.findByIdAndUserId(id,uid).orElseThrow(()->nf("Project not found")); e.setName(r.name()); e.setSummary(n(r.summary())); e.setStack(n(r.stack())); return new ProjectResponse(e.getId().toString(),e.getName(),e.getSummary(),e.getStack()); }
 @Transactional public void deleteProject(UUID uid, UUID id){ projects.delete(projects.findByIdAndUserId(id,uid).orElseThrow(()->nf("Project not found"))); }
 @Transactional public ApplicationResponse createApplication(UUID uid, ApplicationRequest r){ var e=new CareerApplicationEntity(); e.setUser(user(uid)); applyApp(e,r); apps.save(e); return toApp(e); }
 @Transactional public ApplicationResponse updateApplication(UUID uid, UUID id, ApplicationRequest r){ var e=apps.findByIdAndUserId(id,uid).orElseThrow(()->nf("Application not found")); applyApp(e,r); return toApp(e); }
 @Transactional public void deleteApplication(UUID uid, UUID id){ apps.delete(apps.findByIdAndUserId(id,uid).orElseThrow(()->nf("Application not found"))); }
 private void applyApp(CareerApplicationEntity e, ApplicationRequest r){ e.setRole(r.role()); e.setCompany(r.company()); e.setStatus(r.status()); e.setUpdatedLabel(n(r.updatedLabel())); e.setNextStep(n(r.nextStep())); e.setActivityDate(r.activityDate()); }
 private ApplicationResponse toApp(CareerApplicationEntity e){ return new ApplicationResponse(e.getId().toString(),e.getRole(),e.getCompany(),e.getStatus(),e.getUpdatedLabel(),e.getNextStep(),e.getActivityDate()); }
 private String n(String s){ return s==null?"":s; }
 private ApiException nf(String m){ return new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND",m); }
}
