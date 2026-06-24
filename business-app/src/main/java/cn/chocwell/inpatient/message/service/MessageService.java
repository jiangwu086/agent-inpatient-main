package cn.chocwell.inpatient.message.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.message.entity.Message;
import cn.chocwell.inpatient.message.entity.MessageResource;
import cn.chocwell.inpatient.message.mapper.MessageMapper;
import cn.chocwell.inpatient.message.mapper.MessageResourceMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class MessageService {
    private final MessageMapper messageMapper;
    private final MessageResourceMapper resourceMapper;
    private final MessagePushService pushService;

    public MessageService(MessageMapper messageMapper, MessageResourceMapper resourceMapper,
                          MessagePushService pushService) {
        this.messageMapper = messageMapper;
        this.resourceMapper = resourceMapper;
        this.pushService = pushService;
    }

    public PageResult<Map<String, Object>> list(Long recipientId, String category, String status,
                                                String search, OffsetDateTime from, OffsetDateTime to,
                                                long page, long size) {
        QueryWrapper<Message> q = new QueryWrapper<Message>().eq("recipient_id", recipientId);
        if (status == null || status.isBlank()) {
            q.ne("status", "deleted");
        } else {
            q.eq("status", status);
        }
        if (category != null && !category.isBlank()) q.eq("category", category);
        if (search != null && !search.isBlank()) {
            q.and(w -> w.like("title", search).or().like("summary", search));
        }
        if (from != null) q.ge("created_at", from);
        if (to != null) q.le("created_at", to);
        q.orderByDesc("created_at");

        Page<Message> p = new Page<>(page, Math.min(200, size));
        Page<Message> r = messageMapper.selectPage(p, q);
        List<Map<String, Object>> items = r.getRecords().stream().map(this::toView).collect(Collectors.toList());
        return PageResult.of(items, r.getTotal(), r.getCurrent(), r.getSize());
    }

    public Map<String, Object> detailAndMarkRead(Long id, Long recipientId) {
        Message m = messageMapper.selectById(id);
        if (m == null || !Objects.equals(m.getRecipientId(), recipientId)) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "消息不存在");
        }
        if ("unread".equals(m.getStatus())) {
            m.setStatus("read");
            m.setReadAt(OffsetDateTime.now());
            messageMapper.updateById(m);
        }
        return toView(m);
    }

    @Transactional
    public void markRead(Long id, Long recipientId) {
        Message m = messageMapper.selectById(id);
        if (m == null || !Objects.equals(m.getRecipientId(), recipientId)) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        if (!"unread".equals(m.getStatus())) return;
        m.setStatus("read");
        m.setReadAt(OffsetDateTime.now());
        messageMapper.updateById(m);
    }

    @Transactional
    public void markUnread(Long id, Long recipientId) {
        Message m = messageMapper.selectById(id);
        if (m == null || !Objects.equals(m.getRecipientId(), recipientId)) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        m.setStatus("unread");
        m.setReadAt(null);
        messageMapper.updateById(m);
    }

    @Transactional
    public void archive(Long id, Long recipientId) {
        Message m = messageMapper.selectById(id);
        if (m == null || !Objects.equals(m.getRecipientId(), recipientId)) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        m.setStatus("archived");
        m.setArchivedAt(OffsetDateTime.now());
        messageMapper.updateById(m);
    }

    @Transactional
    public void delete(Long id, Long recipientId) {
        Message m = messageMapper.selectById(id);
        if (m == null || !Objects.equals(m.getRecipientId(), recipientId)) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        m.setStatus("deleted");
        messageMapper.updateById(m);
    }

    @Transactional
    public int batchRead(List<Long> ids, Long recipientId) {
        if (ids == null || ids.isEmpty()) return 0;
        UpdateWrapper<Message> u = new UpdateWrapper<Message>()
                .in("id", ids)
                .eq("recipient_id", recipientId)
                .eq("status", "unread")
                .set("status", "read")
                .set("read_at", OffsetDateTime.now());
        return messageMapper.update(null, u);
    }

    @Transactional
    public int readAll(Long recipientId, String category) {
        UpdateWrapper<Message> u = new UpdateWrapper<Message>()
                .eq("recipient_id", recipientId)
                .eq("status", "unread")
                .set("status", "read")
                .set("read_at", OffsetDateTime.now());
        if (category != null && !category.isBlank()) u.eq("category", category);
        return messageMapper.update(null, u);
    }

    public Map<String, Object> unreadCount(Long recipientId) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("task", 0);
        out.put("alert", 0);
        out.put("chat", 0);
        out.put("system", 0);
        out.put("approval", 0);
        long total = 0;
        for (Map<String, Object> r : messageMapper.selectUnreadCountByCategory(recipientId)) {
            String cat = (String) r.get("category");
            Number cnt = (Number) r.get("cnt");
            out.put(cat, cnt.longValue());
            total += cnt.longValue();
        }
        out.put("total", total);
        return out;
    }

    /** 内部接口：业务 service 触发发送消息。@Internal 表示非 HTTP 暴露。 */
    @Transactional
    public Message send(SendMessageRequest req) {
        Message m = new Message();
        m.setCategory(req.category);
        m.setPriority(req.priority == null ? "normal" : req.priority);
        m.setRecipientId(req.recipientId);
        m.setSenderId(req.senderId);
        m.setSenderName(req.senderName);
        m.setTitle(req.title);
        m.setSummary(req.summary);
        m.setBody(req.body);
        m.setStatus("unread");
        m.setCreatedAt(OffsetDateTime.now());
        m.setOrgId(1L);
        messageMapper.insert(m);
        if (req.related != null) {
            for (MessageResource r : req.related) {
                r.setMessageId(m.getId());
                r.setOrgId(1L);
                resourceMapper.insert(r);
            }
        }
        Map<String, Object> view = toView(m);
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    pushService.publish(m.getRecipientId(), view);
                }
            });
        } else {
            pushService.publish(m.getRecipientId(), view);
        }
        return m;
    }

    private Map<String, Object> toView(Message m) {
        Map<String, Object> v = new LinkedHashMap<>();
        v.put("id", String.valueOf(m.getId()));
        v.put("category", m.getCategory());
        v.put("priority", m.getPriority());
        v.put("status", m.getStatus());
        v.put("title", m.getTitle());
        v.put("summary", m.getSummary());
        v.put("body", m.getBody());
        Map<String, Object> sender = new LinkedHashMap<>();
        sender.put("name", m.getSenderName() == null ? "系统" : m.getSenderName());
        v.put("sender", sender);
        v.put("sentAt", m.getCreatedAt());
        // related
        List<MessageResource> rs = resourceMapper.selectList(new QueryWrapper<MessageResource>().eq("message_id", m.getId()));
        if (!rs.isEmpty()) {
            List<Map<String, Object>> related = new ArrayList<>();
            for (MessageResource r : rs) {
                Map<String, Object> rv = new LinkedHashMap<>();
                rv.put("type", r.getResourceType());
                rv.put("id", r.getResourceId());
                rv.put("label", r.getLabel());
                rv.put("link", r.getLink());
                related.add(rv);
            }
            v.put("related", related);
        }
        return v;
    }

    /** Internal send request DTO */
    public static class SendMessageRequest {
        public String category;
        public String priority;
        public Long recipientId;
        public Long senderId;
        public String senderName;
        public String title;
        public String summary;
        public String body;
        public List<MessageResource> related;

        public static SendMessageRequest of(String category, Long recipient, String title, String summary) {
            SendMessageRequest r = new SendMessageRequest();
            r.category = category;
            r.recipientId = recipient;
            r.title = title;
            r.summary = summary;
            Long uid = CurrentUserHolder.get() == null ? null : CurrentUserHolder.get().getId();
            String uname = CurrentUserHolder.get() == null ? "系统" : CurrentUserHolder.get().getDisplayName();
            r.senderId = uid;
            r.senderName = uname;
            return r;
        }
    }
}
