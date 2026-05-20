# 回滚预案 Playbook

> 适用：agent-inpatient 私有化部署
> 范围：5 类常见生产故障的判定 + 处置流程
> 工具：`deploy/rollback.sh`、`deploy/backup/pg-restore.sh`、Flyway

## 总原则

1. **先恢复服务、再追根因**：医院业务（医嘱审核）不可中断超 30 分钟
2. **快照先行**：任何回滚操作前必须有当前状态备份
3. **不可逆操作要求二次确认**（脚本已内置 `yes` prompt）
4. **回滚必须留痕**：所有操作记录到 `deploy/.state/rollback.log`

## 角色 / 联系人

| 角色 | 职责 |
|------|------|
| 现场运维 | 执行 `rollback.sh`，监控 healthz |
| 后端 on-call | 判定迁移是否需 undo、确认数据一致性 |
| 产品 on-call | 通报临床科室，决定降级范围 |

---

## 场景 1：代码 bug（应用层异常）

**判定**：应用启动正常但触发业务错误（500、空指针、规则误判）

**步骤**：
```bash
# 1. 不需要恢复数据库，仅切镜像
./deploy/rollback.sh

# 2. 验证
curl -f http://localhost:18080/api/healthz
# 抽样跑 1 个审方场景

# 3. 通报
```

**预期耗时**：5 分钟

---

## 场景 2：DB 迁移失败（Flyway 报错或语义错误）

**判定**：`business-app` 启动报 Flyway 错；或迁移成功但发现 schema 与预期不一致

**步骤**：
```bash
# 1. 停应用，避免脏写
docker compose stop business-app

# 2. 立即备份当前 DB
./deploy/backup/pg-backup.sh

# 3. 决策路径：
#    A. 新迁移仅加列且无数据填充 -> 直接 rollback 镜像即可
./deploy/rollback.sh

#    B. 新迁移有破坏性变更（DROP COLUMN / DROP TABLE）-> 恢复 DB
./deploy/rollback.sh --restore-db

#    C. 有 flyway-undo 脚本（Teams 版） -> 触发 undo
./deploy/rollback.sh --undo-migration
```

**预期耗时**：A 5 分钟、B/C 15-30 分钟（看库大小）

**事后**：
- 在 `business-app/src/main/resources/db/migration/` 添加修正版迁移 V<n+1>__fix_*.sql
- 不要手动改库，不要回写历史 V<n>__ 文件

---

## 场景 3：配置错误（mapping、字典、prompt）

**判定**：应用正常但业务规则异常（如剂量计算、AI 输出格式）

**步骤**：
```bash
# 1. 配置走 DB（mapping_rule / dict_item 表）或 prompt 配置版本表
#    直接通过管理后台回滚到上一版（推荐）
#    或：

# 2. 从备份还原仅相关配置表（避免影响业务表）
docker exec inpatient-postgres pg_restore -U inpatient -d inpatient \
    --table=mapping_rule --table=dict_item --data-only \
    /tmp/restore.dump

# 3. 触发应用刷新缓存
curl -X POST http://localhost:18080/api/v1/admin/config/_reload \
    -H "Authorization: Bearer <admin-token>"
```

**预期耗时**：5-10 分钟

---

## 场景 4：性能下降（高延迟、慢查询）

**判定**：API P99 > 3s 持续 5 分钟，或 PG `pg_stat_statements` 出现新热点

**步骤**：
```bash
# 1. 不一定需要回滚镜像，先尝试：
#    a. 看是否新版引入新查询/索引缺失
docker exec inpatient-postgres psql -U inpatient -d inpatient -c "
    SELECT query, calls, mean_exec_time
    FROM pg_stat_statements ORDER BY mean_exec_time DESC LIMIT 10;"

#    b. 如确认新版回归 -> 走代码回滚（场景 1）
./deploy/rollback.sh

# 2. 临时降级：缩容并发
docker exec inpatient-business-app sh -c '...'   # 限流配置项

# 3. 留 24h 观察，再决定是否补热修
```

**预期耗时**：诊断 10-30 分钟、回滚 5 分钟

---

## 场景 5：数据污染（误删 / 误更新业务数据）

**判定**：业务表数据被错误修改/删除，影响范围已超出可手工修复

**步骤**（PITR 时间点恢复，依赖 WAL 归档）：
```bash
# 1. 立即停所有写入
docker compose stop business-app ai-engine

# 2. 立即备份当前状态（保留污染快照便于事后分析）
./deploy/backup/pg-backup.sh

# 3. 选择恢复方式：
#    A. 仅个别表，可从最新 dump 抽取
docker exec inpatient-postgres pg_restore -U inpatient -d inpatient \
    --table=<table-name> --data-only /tmp/restore.dump

#    B. 全库 PITR 到污染前时间点（需要 wal_archive 完整）
#       1) 停 PG
docker compose stop postgres
#       2) 准备 recovery.signal + restore_command
#       (详细步骤参考 PostgreSQL PITR 文档)

# 4. 验证数据一致性后启动应用
./deploy/rollback.sh --restore-db    # 包装版本
```

**预期耗时**：1-4 小时

**事后**：
- 复盘人员/工具/权限：是不是 IAM 权限边界缺失？
- 加 audit_log 告警：删除/批量更新动作 webhook

---

## 演练频率（合规要求）

| 演练 | 频率 | 工具 |
|------|------|------|
| 备份恢复演练 | 每月 1 次 | `pg-restore.sh --latest --drill` |
| 应用回滚 | 每季度 1 次 | 测试环境 `upgrade -> rollback` 全流程 |
| PITR 时间点恢复 | 每半年 1 次 | 准生产环境 |

## 验证清单（每次回滚必跑）

- [ ] `curl http://localhost:18080/api/healthz` 返回 200
- [ ] `curl http://localhost:18000/health` 返回 200
- [ ] 前端首页 18800 可打开
- [ ] `SELECT count(*) FROM audit_log WHERE created_at > now() - interval '1 hour';` > 0
- [ ] 跑一遍抗菌药物审方 demo 通路
- [ ] 关键业务指标对账：处方数 / 用户数 / 工作流数 与回滚前一致

## 日志 / 留痕

每次回滚后追加一条记录：

```bash
cat >> deploy/.state/rollback.log <<EOF
$(date '+%F %T') ${USER} from=${CUR_VERSION} to=${TO_VERSION} reason="<填写>"
EOF
```
