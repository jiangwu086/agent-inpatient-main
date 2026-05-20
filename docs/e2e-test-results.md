# e2e 测试结果（按批次）

> 每个批次实施完后跑一遍端到端测试，结果落本档。


## B1 · IAM + 通用基础设施 · 2026-05-20T09:08:53Z

**PASS** · 19/19 通过

| 用例 | 结果 | 实际 |
|---|---|---|
| healthz status | ✓ PASS | `ok` |
| healthz 白名单 200 | ✓ PASS | `200` |
| 未登录拦截 401 | ✓ PASS | `401` |
| 错误密码返业务错误码 20003 | ✓ PASS | `20003` |
| admin 登录返 JWT | ✓ PASS | `<non-empty>` |
| 当前用户 username | ✓ PASS | `admin` |
| 权限包含 super_admin | ✓ PASS | `contains super_admin` |
| 用户分页 total | ✓ PASS | `<non-empty>` |
| 用户分页 page | ✓ PASS | `1` |
| 用户详情 id=1 | ✓ PASS | `1` |
| 用户详情 username | ✓ PASS | `admin` |
| 用户详情含 super_admin | ✓ PASS | `contains super_admin` |
| 角色列表非空 | ✓ PASS | `<non-empty>` |
| 权限列表 | ✓ PASS | `<non-empty>` |
| 科室树 | ✓ PASS | `<non-empty>` |
| Profile 当前 user id=1 | ✓ PASS | `1` |
| 审计日志 list | ✓ PASS | `<non-empty>` |
| 登出 code=0 | ✓ PASS | `0` |
| 旧 token 失效 | ✓ PASS | `10002` |

