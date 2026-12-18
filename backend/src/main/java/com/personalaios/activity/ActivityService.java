package com.personalaios.activity;
import com.personalaios.activity.ActivityDtos.*; import com.personalaios.common.ApiException; import com.personalaios.user.*; import org.springframework.http.HttpStatus; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional; import java.util.*;
@Service
public class ActivityService {
 private final UserRepository users; private final ActivityLogRepository logs; private final NotificationRepository notifications;
 public ActivityService(UserRepository users,ActivityLogRepository logs,NotificationRepository notifications){this.users=users;this.logs=logs;this.notifications=notifications;}
 private User user(UUID id){return users.findById(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"USER_NOT_FOUND","User not found"));}
 @Transactional(readOnly=true) public List<ActivityResponse> list(UUID uid){ return logs.findAllByUserIdOrderByCreatedAtDesc(uid).stream().map(a->new ActivityResponse(a.getId().toString(),a.getModuleCode(),a.getModuleLabel(),a.getTitle(),a.getDetail(),a.getCreatedAt())).toList(); }
 @Transactional(readOnly=true) public List<NotificationResponse> notifications(UUID uid){ return notifications.findAllByUserIdOrderByCreatedAtDesc(uid).stream().map(this::toN).toList(); }
 @Transactional public NotificationResponse createNotification(UUID uid, CreateNotificationRequest r){ var n=new NotificationEntity(); n.setUser(user(uid)); n.setCode(r.code()); n.setTitle(r.title()); n.setBody(r.body()==null?"":r.body()); n.setModuleCode(r.moduleCode()); n.setRoute(r.route()==null?"/":r.route()); n.setTimeLabel(r.timeLabel()==null?"":r.timeLabel()); notifications.save(n); return toN(n); }
 @Transactional public NotificationResponse markRead(UUID uid, UUID id, boolean read){ var n=notifications.findByIdAndUserId(id,uid).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND","Notification not found")); n.setRead(read); return toN(n); }
 @Transactional public void dismiss(UUID uid, UUID id){ var n=notifications.findByIdAndUserId(id,uid).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND","Notification not found")); n.setDismissed(true); }
 private NotificationResponse toN(NotificationEntity n){ return new NotificationResponse(n.getId().toString(),n.getCode(),n.getTitle(),n.getBody(),n.getModuleCode(),n.getRoute(),n.getTimeLabel(),n.isRead(),n.isDismissed()); }
}
