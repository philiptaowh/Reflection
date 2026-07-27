# 2_ARCHITECTURE.md: 架构红线与技术栈 (Personal Reflection System)

> 配套文档：`docs/1_PRD.md`（产品需求）、`docs/原型.md`（原型架构）、`docs/SKILL.md`（工程红线）。

## 0. 环境基线 (Environment Baseline)

> 本节是后续 §7 所有命令的约定来源；任何命令都依赖本节定义。

| 名称 | 路径 | 用途 |
|------|------|------|
| `PY` | `C:/ProgramData/anaconda3/python.exe` | **base conda 环境**（Python 3.12.7）的解释器，已含 SQLAlchemy 2.0.34 + Alembic 1.13.3 + Pydantic 2.8.2 + httpx + pytest；本项目选此为后端解释器 |

**为什么不用 `aola-project` / `pytorch_gpu`**：扫描 6 个 conda 环境后，`aola-project`（Python 3.13.2）完全没有后端库（全为 GUI/游戏栈），`pytorch_gpu` 含 PyTorch 重负载且 Python 3.10.18 偏旧，`base` 主流稳定且只缺 fastapi/uvicorn/ruff 三个包 → 综合最优。

**前置一次性安装**（只需跑一次）：
```bash
$PY -m pip install fastapi 'uvicorn[standard]' ruff
```
安装完成后 `PY` 与 `pip` 即可承担 §7 所有后端命令。

**前端环境**：独立的 Node.js，与 conda 完全解耦；不在本节展开，留给 §7。

---

## 1. 技术栈 (Tech Stack)

### 前端
| 类别 | 选型 | 理由 |
|------|------|------|
| 框架 | **React 19 + Vite** | 与 SKILL.md 默认一致；极简应用，无需 SSR |
| 语言 | **TypeScript 5.x (strict)** | 类型安全，避免 schema/字段对不齐事故 |
| 样式 | **Tailwind CSS 3.4**（**非 4.x**） | 稳定性优先；3.4 文档/插件/示例完整，够本项目用 |
| 路由 | **React Router v6**（BrowserRouter） | 两个一级页面（A / B）+ Modal 弹窗 |
| 服务端状态 | **TanStack Query v5**（**仅用 `useQuery` / `useMutation`**，不引入 devtools） | 提交乐观更新、自动 refetch |
| 国际化 | **react-i18next** | 强制红线；MVP 仅交付 zh-CN + en 占位 |
| 表单 | **受控 `<textarea>` + 自写 `utils/validate.ts`**（**不使用 react-hook-form / zod**） | 4 段字段不值得引一套表单库；少 ~50KB |
| E2E | **Playwright** | F-13 必备 |
| 单元测试 | ❌ **不引入 Vitest + RTL** | 2 个一级页面 + E2E 已能覆盖关键路径 |

### 后端
| 类别 | 选型 | 理由 |
|------|------|------|
| 解释器 | **`PY` 路径下的 base conda env**（Python 3.12.7） | 见 §0 |
| 框架 | **FastAPI 0.115+** | SKILL.md 默认；异步、Pydantic 内建、OpenAPI 自带 |
| ORM | **SQLAlchemy 2.0**（同步即可） | 单用户本地版无需异步；Alembic 顺畅 |
| 迁移 | **Alembic** | 强红线：禁止手动 DDL |
| 校验 | **Pydantic v2** | 与 FastAPI 同源，schema 双用（请求/响应/ORM） |
| 日志 | **stdlib `logging`** + `RotatingFileHandler` → `backend/logs/app.log`（**不使用 loguru**） | 少一个依赖；stdlib 满足 4_BACKEND_DB 日志规范 |

可靠性补充：前端只访问同源 `/api/v1`，开发环境由 Vite 代理；创建认知与日志携带 `Idempotency-Key`，业务写入和幂等响应记录在同一 SQLite 事务内。所有响应返回 `X-Request-ID`，前端错误通过受限、脱敏的 `/api/v1/client-errors` 接口归档。
| 测试 | **pytest + FastAPI TestClient** | 不引入额外容器 |
| 静态类型 | ❌ **不引入 mypy / pyright** | Pydantic v2 已在边界做强校验，边际收益低 |
| 包管理 | **conda `base` + pip**（**不使用 uv**） | 与 conda 工作流契合，避免 path 冲突 |
| 依赖清单 | `backend/requirements.txt` | 精确锁版本：`fastapi==0.115.x`、`sqlalchemy==2.0.x`、`alembic==1.13.x`、`pydantic==2.8.x`、`pytest==7.4.x`、`ruff==0.x` |

### 数据
| 类别 | 选型 | 理由 |
|------|------|------|
| 开发 | **SQLite**（单文件 `backend/data/reflections.db`） | 单用户本地版零配置 |
| 生产 | 暂不部署；如需迁移到 MySQL，由 Alembic 兜底 | 不在 MVP 范围 |

### 前端 ↔ 后端
- 协议：纯 **REST JSON**（无 SSE/WS）；F-04 / F-08 提交后返回完整资源，由前端跳转。
- 跨域：开发期 Vite proxy `/api` → `http://localhost:8000`（见 `frontend/vite.config.ts`）。

---

## 2. 架构红线 (Architectural Redlines)

> 🛡️ 本节是 AI 编码的**硬约束**。任何冲突以本节为准；如有改动需先回到 1_PRD 决策表追加问题并经用户授权。

### R-1：网关原则 (Gateway Principle)
- **强制**：前端所有业务请求必须经 `frontend/src/api/` 调用，命中 `http://localhost:8000/api/v1/*` REST 端点。
- **禁止**：前端直接读取本地 SQLite / 调用任何第三方私有接口 / 引入 LLM。
- **理由**：保持"前端薄、后端厚"，未来切云端只换后端实现。

### R-2：三层模块职责 (Three-Layer Responsibility)
| 层 | 路径 | 职责 | 禁止 |
|----|------|------|------|
| **API 层（路由）** | `backend/app/api/` | 只做参数解析、调用 service、返回响应 | 写业务逻辑、写 SQL |
| **Service 层（领域）** | `backend/app/services/` | 业务规则编排（状态机、提交合并、搜索过滤） | 直接拿 `session.execute` |
| **Repository 层（数据）** | `backend/app/repositories/` | 纯数据访问，封装所有 `SELECT/INSERT/UPDATE` | 改全局对象、调用 service |

**跨层依赖方向**：`api → services → repositories → models`，反方向依赖视为违例。

### R-3：单用户本机版的"租户隔离"处理 (Tenant Isolation Adaptation)
- ❌ **不实现**：JWT、登录、注册、RBAC、Auth Middleware —— 1_PRD §4 已明确 Out-of-Scope。
- ✅ **保留**：`cognitions.user_id` / `reflection_logs.user_id` 字段（常量值 `"local"`），**所有 Repository 查询必须显式 `WHERE user_id = 'local'`**。
- 📌 **目的**：未来切换多租户时，仅替换 user_id 来源，不破坏数据契约。

```python
# ✅ 正确
def list_active(self) -> list[CognitionORM]:
    return self.session.execute(
        select(CognitionORM).where(
            CognitionORM.user_id == LOCAL_USER_ID,
            CognitionORM.status == "active",
        )
    ).scalars().all()

# ❌ 违规：缺 user_id
def list_active(self):
    return self.session.execute(
        select(CognitionORM).where(CognitionORM.status == "active")
    ).scalars().all()
```

`LOCAL_USER_ID = "local"` 在 `backend/app/config.py` 中定义为唯一来源。

### R-4：测试可达性 (Testability First)
- 所有交互组件（按钮、输入框、列表项、卡片）必须挂载 `data-testid="..."` 属性；具体命名规范见 `3_UI_RULES.md` §1。
- E2E 测试严禁依赖 i18n 文案或文本选择器；只允许 `[data-testid="..."]` 或 ARIA 语义。

### R-5：安全拦截与 HITL (Human-in-the-loop)
- 破坏性系统命令（`rm -rf`、`drop table`、`kill` 等）必须先经用户口头/书面确认。
- 数据库连接字符串输出到日志前必须 `<REDACTED>`。
- API Key 不持久化到仓库；必须经用户确认后才允许写入 `.env`。

### R-6：提交完整性 (Surgical Fidelity)
- 不允许 `// ...rest of code` / `/* unchanged */` 占位；交付的代码块必须语法完整、可直接落地。
- 不允许"清理"无关代码（禁止顺手重命名/格式化任务外区域）。

---

## 3. 目录结构规范 (Folder Structure)

```
Reflections/
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI app 实例、CORS、异常处理
│   │   ├── config.py               # Settings (DB_PATH, LOG_LEVEL, LOCAL_USER_ID)
│   │   ├── db.py                   # SQLAlchemy engine/session/scoped_session
│   │   ├── api/                    # 仅做路由
│   │   │   ├── cognitions.py
│   │   │   ├── logs.py
│   │   │   └── search.py           # F-12 模糊搜索
│   │   ├── services/               # 业务编排
│   │   │   ├── cognition_service.py    # 状态机（abandon/restore/merge）
│   │   │   └── log_service.py          # 提交合并、空认知模式
│   │   ├── repositories/           # 数据访问
│   │   │   ├── cognition_repo.py
│   │   │   └── log_repo.py
│   │   ├── models/                 # SQLAlchemy ORM
│   │   │   ├── cognition.py
│   │   │   └── log.py
│   │   ├── schemas/                # Pydantic 请求/响应
│   │   │   ├── cognition.py
│   │   │   └── log.py
│   │   ├── exceptions.py           # 自定义异常 + handler
│   │   └── utils/
│   │       ├── search.py           # LIKE '%kw%' 命中策略
│   │       ├── state_machine.py    # 恢复时合并经验格式
│   │       └── logging_config.py   # stdlib logging 写入 backend/logs/app.log
│   ├── alembic/
│   │   ├── env.py
│   │   └── versions/               # 迁移脚本
│   ├── tests/
│   │   ├── conftest.py             # test.sqlite + 测试种子
│   │   ├── unit/                   # pytest 单元
│   │   └── e2e/                    # FastAPI TestClient 集成
│   ├── logs/
│   │   └── app.log                 # stdlib logging 持久化目标（.gitignore）
│   ├── data/                       # .gitignore
│   │   └── reflections.db          # SQLite 文件
│   ├── requirements.txt            # 锁定依赖版本
│   ├── alembic.ini
│   └── README.md
│
├── frontend/
│   ├── public/
│   │   └── locales/                # 备用：若通过静态目录提供语言包
│   │       ├── en/translation.json
│   │       └── zh-CN/translation.json
│   ├── src/
│   │   ├── main.tsx                # 入口
│   │   ├── App.tsx                 # Router + Layout
│   │   ├── components/             # 通用 UI
│   │   │   ├── CognitionCard.tsx
│   │   │   ├── LogEditor.tsx
│   │   │   ├── ExperienceCard.tsx
│   │   │   ├── ConfirmModal.tsx
│   │   │   ├── NavBar.tsx
│   │   │   └── SearchBar.tsx
│   │   ├── pages/
│   │   │   ├── Library.tsx         # 页面 A：认知清单
│   │   │   └── Workshop.tsx        # 页面 B：反思日志
│   │   ├── hooks/                  # 自定义 hooks（View / Hook 拆分原则）
│   │   │   ├── useCognitions.ts
│   │   │   ├── useLogs.ts
│   │   │   └── useSearch.ts
│   │   ├── api/                    # R-1 网关层（唯一允许 fetch 的位置）
│   │   │   ├── client.ts           # fetch wrapper：统一 baseURL/headers/异常
│   │   │   ├── cognitions.ts
│   │   │   └── logs.ts
│   │   ├── i18n/
│   │   │   ├── index.ts
│   │   │   └── locales/
│   │   │       ├── en/translation.json     # 占位
│   │   │       └── zh-CN/translation.json  # 主语言
│   │   ├── utils/
│   │   │   └── validate.ts         # M1：自写表单校验（S/A/R 必填、Experience 条件必填、reason 非空）
│   │   ├── types/
│   │   │   └── api.ts              # Cognition/Log TS 类型，与 4_BACKEND_DB 字段对齐
│   │   ├── styles/
│   │   │   └── index.css
│   │   └── router.tsx
│   ├── tests/
│   │   └── e2e/                    # Playwright specs（覆盖 F-13 关键路径）
│   ├── playwright.config.ts
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── vite.config.ts
│   └── tsconfig.json
│
├── docs/                           # 文档与红线
│   ├── 0_TASKLIST.md
│   ├── 1_PRD.md
│   ├── 2_ARCHITECTURE.md           # 本文件
│   ├── 3_UI_RULES.md
│   ├── 4_BACKEND_DB.md
│   ├── 5_AGENT_RULES.md
│   ├── 原型.md
│   └── SKILL.md
│
└── README.md
```

**前端目录信条**：
- 复杂组件必须拆 `View`（DOM）+ `Hook`（逻辑）。
- 任何含状态/副作用逻辑必须在 `hooks/`，不允许在 `pages/` 内堆叠 `useEffect`。
- 任何业务校验函数必须在 `utils/validate.ts`，不允许散落在组件内联。

---

## 4. 数据流契约 (Data Flow Contract)

> 此处给出 MVP 端点骨架；具体字段、Status Code 在 4_BACKEND_DB.md 中定义。

### 4.1 REST API 规范
- **Base URL**：`/api/v1`
- **认证**：无（`LOCAL_USER_ID` 常量在后端注入）。
- **响应**：见 §6 统一响应格式。

### 4.2 端点清单（按资源）

#### Cognitions
| 方法 | 路径 | 说明 | 关键响应 |
|------|------|------|---------|
| `GET` | `/api/v1/cognitions` | 列表；query: `status=active\|abandoned`，默认 `active` | `{code:0, data:[...]}` |
| `POST` | `/api/v1/cognitions` | 在页面 A 直接创建（含来源文字） | 201 + 完整对象 |
| `GET` | `/api/v1/cognitions/{id}` | 详情 | `{code:0, data:{...}}` |
| `PUT` | `/api/v1/cognitions/{id}` | 修改（F-09） | `{code:0, data:{...}}` |
| `POST` | `/api/v1/cognitions/{id}/abandon` | 状态机（F-07）；请求体携带 `reason` | `{code:0, data:{...}}` |
| `POST` | `/api/v1/cognitions/{id}/restore` | 状态机（F-08）；请求体携带 `reason` | `{code:0, data:{...}}` |
| `GET` | `/api/v1/cognitions/{id}/logs` | 关联日志筛选（F-06） | `{code:0, data:[...]}` |

#### ReflectionLogs
| 方法 | 路径 | 说明 | 关键响应 |
|------|------|------|---------|
| `GET` | `/api/v1/logs` | 列表；query: `cognition_id` 可选 | `{code:0, data:[...]}` |
| `POST` | `/api/v1/logs` | 提交（F-04）；空认知模式由后端识别 | 201 + 完整对象 |
| `GET` | `/api/v1/logs/{id}` | 详情（F-05 弹窗数据源） | `{code:0, data:{...}}` |
| `PUT` | `/api/v1/logs/{id}` | 修改（F-09） | `{code:0, data:{...}}` |
| `DELETE` | `/api/v1/logs/{id}` | 删除（F-10） | 204 |

#### Search (F-12)
| 方法 | 路径 | 说明 |
|------|------|------|
| `GET` | `/api/v1/search?q=...&scope=cognitions\|logs` | 单一端点；MVP 默认查认知列表（命中 `cognition.title` 或其任一绑定 log 的 S/A/R/E）。`scope=all` 时合并返回 |

### 4.3 提交流程的状态分支（核心）

**空认知模式提交**（页面 B 锚点 = 空）：
```
POST /api/v1/logs  body = { mode: "new_cognition", experience, situation, analysis, result }
  └─ service 内部：
     1. 创建 Cognition{ content = experience, source_text = "S:\n...\nA:\n...\nR:\n..." }
     2. 创建 ReflectionLog{ cognition_id = <新 id>, experience = "" }
  └─ 响应：返回 Log 对象；前端跳转 /cognitions/<新 id>
```

**绑定认知提交**（页面 B 锚点 = 已选）：
```
POST /api/v1/logs  body = { cognition_id, experience?, situation, analysis, result }
  └─ service 内部：
     1. 验证 cognition_id 存在 + user_id 匹配
     2. 创建 ReflectionLog{ cognition_id, experience (可空) }
```

**放弃 / 恢复**（F-07 / F-08）：
```
POST /api/v1/cognitions/{id}/abandon  body = { reason (非空校验) }
  └─ service: status="abandoned", abandoned_reason=reason, abandoned_at=now()

POST /api/v1/cognitions/{id}/restore  body = { reason (非空校验) }
  └─ service:
     1. status="active", restored_reason=reason, restored_at=now()
     2. 生成合成经验字符串（§5.3 PRD 锁定格式："[放弃原因] ...\n[恢复原因] ..."）
     3. 创建"审计型" ReflectionLog{ cognition_id, experience=<合成经验>, situation="(recovery audit)", analysis="", result=""}
```

---

## 5. 状态机与领域规则 (State Machine & Domain Rules)

> 写在 2_ARCHITECTURE 而非 5_AGENT_RULES，因为这些是**领域边界**而不是"AI 编码行为"。

| 事件 | 前置 | 后置 | 失败守卫 |
|------|------|------|---------|
| create_cognition_direct | 任意 | cognition 行入表，status=active | title/content/source_text 不可空 |
| create_log_with_cognition | cognition 存在且 active 或 abandoned | log 入表，experience 可空 | S/A/R 不可空；experience 可空 |
| create_log_new_cognition | 任意 | 先 cognition 后 log，事务内完成 | experience 不可空（空认知模式） |
| abandon | status=active | status=abandoned, 写 reason+时间戳 | reason 不可空；已是 abandoned 报 409 |
| restore | status=abandoned | status=active, 写 reason+时间戳，追加审计 log | reason 不可空；已是 active 报 409 |
| delete_log | log 存在 | 删除；不联动 cognition | log 不存在 404 |

> 事务边界：所有"先 cognition 后 log"的写操作必须在同一个 SQLAlchemy session/transaction 内，杜绝半成品落库。

---

## 6. 统一响应格式 (Common Response)

### 成功
```json
{ "code": 0, "data": { /* 资源对象或数组 */ } }
```

### 失败
```json
{ "code": 42201, "message": "Experience is required in new_cognition mode", "details": { "field": "experience" } }
```

| Code 区段 | 含义 |
|-----------|------|
| `0` | 成功 |
| `4xxxx` | 业务校验错误（含 reason 必空、状态机冲突等） |
| `42xxx` | 校验/必填错误（与 HTTP 422 对齐） |
| `5xxxx` | 后端异常（落到全局 handler 后回到 200 响应体） |
| `9xxxx` | 资源不存在 / 404 |

> 强烈建议保持 `HTTP status` 也返回正确（201/204/4xx/5xx）；响应体 `code` 字段是为前端做分支判断的最稳契约。

### 分页 / 列表约定（暂略）
- MVP 阶段列表不做分页；当认知总数过百后再引入 `?page=&size=`。

---

## 7. 🛠️ 自测与验证命令 (Verification Hub)

> **AI 必读：** 任何任务打勾前，必须按任务类型运行下列命令；不通过即视为未完成。

### 变量约定
```bash
PY=C:/ProgramData/anaconda3/python.exe
```

### 后端
```bash
# 静态检查
$PY -m ruff check .

# 单元 / 集成测试
$PY -m pytest -q

# 启动 + 接口冒烟（仅 dev 环境）
$PY -m uvicorn app.main:app --reload --port 8000 &
sleep 2
curl -sf http://localhost:8000/api/v1/healthz  # 期望 {"code":0,"data":{"ok":true}}
```

### 前端
```bash
# 类型检查
npm run typecheck

# 编译
npm run build

# Lint
npm run lint

# E2E（依赖后端先起）
npm run test:e2e
```

### 跨端冒烟（人工）
1. 起后端：`$PY -m uvicorn app.main:app --reload`
2. 起前端：`npm run dev`
3. 浏览器跑通 F-13 路径

---

## 8. 部署形态（开发期，MVP 限定）

- **不引入** Docker / Compose / K8s / 反向代理。
- 单机本地双进程启动即可：后端 8000 + 前端 5173（Vite 默认）。
- 数据文件位于 `backend/data/reflections.db`，由 `.gitignore` 排除。

---

## 9. 后续 Phase 2+ 才会出现、但本节先显式留口的扩展点

| 扩展点 | 触发条件 | 设计动作（暂不实施） |
|--------|---------|---------------------|
| 切换多用户 | 用户明确要求 | 引入 `auth/` 目录、`Depends(get_current_user)`、JWT；将 `LOCAL_USER_ID` 替换为 `current_user.id` |
| 切换 MySQL | 部署到非本机 | Alembic 已落，仅需 `config.py` 切 `DATABASE_URL` |
| 切换 SSR | 引入 Next.js | 不在 MVP 范围，避免技术栈漂移 |
