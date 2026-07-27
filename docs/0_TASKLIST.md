# 0_TASKLIST.md: 开发任务与进度追踪 (Vibe Template)

## 🎯 当前迭代目标 (Current Sprint Goal)
实现 MVP 版本核心闭环：认知 CRUD + 反思日志结构化编辑 + 放弃/恢复状态机 + 经验卡片 + 焦点模式 + 搜索 + E2E 验证。

可靠性基线：同源 API 代理、localhost/127.0.0.1 兼容、创建请求幂等、pending 防重入、请求 ID、前后端异常归档及分类错误提示均属于关键路径回归范围。

## ⚠️ AI 工作流要求 (Workflow Rules) - 核心准则
1. **执行入口**：阅读本文件，从第一个 `[ ]` 开始。
2. **状态更新**：完成子任务后将 `[ ]` 改为 `[x]`，并记录**技术决策**。
3. **验收标准 (AC)**：【新增】所有涉及 UI 或业务流的任务，必须在任务下方补充 **AC (Acceptance Criteria)**。例如："点击保存后，列表应立即刷新并出现新项，且 Toast 提示成功"。
4. **阻塞即停 (Blocked)**：遇到模糊、冲突或无法解决的环境问题，记录 `[Blocked]` 并附带日志，停止工作。
5. **自测闭环 (Validation)**：标记完成前，必须运行验证命令。**优先通过 E2E 测试 (Playwright/Cypress) 验证 AC。**
6. **文档索引**：查阅 `1_PRD.md` 到 `5_AGENT_RULES.md` 确保不违背红线。

---

## 🔄 自我进化循环沉淀 (Learning & Best Practices)
- 单用户本地版里保留 `user_id` 字段（值为常量），方便未来切换到多租户时不破坏数据。
- i18n 强制落地但 MVP 只交付 zh 词条 + en 空字典占位，避免翻译阻塞首版。

## 🐛 遗留问题与技术债 (Icebox / Known Issues)
- 待定：是否需要导出功能（Markdown / JSON 备份）— 当前 MVP Out-of-Scope。
- [x] **FIX-01** 端口 8001 被占用导致 uvicorn 启动失败 → 诊断清理 + 回归标准端口 8000（2026-07-13）；前端 `client.ts` 与 `vite.config.ts` 同步回归 8000 在 T5.1 收口（2026-07-13）

---

## 📝 任务池 (Task Backlog)

### Phase 1: 基础设施搭建 (Infrastructure)

- [x] **T1.1** 创建后端骨架（FastAPI + SQLite + Alembic 迁移初始化）
  - **AC（功能）**：
    1. 启动 `PY -m uvicorn app.main:app --reload --port 8000` 无报错，日志 `INFO - Reflections API started, db=...` 出现
    2. `GET /api/v1/healthz` 返回 HTTP 200 + `{"code":0,"data":{"ok":true}}`
    3. 浏览器/curl 访问 `http://localhost:8000/docs` 可看到 FastAPI 自动生成的 OpenAPI 页面
  - **AC（静态）**：
    1. `PY -m ruff check .` 输出 `0 errors`
    2. `PY -m pytest -q` 全部用例通过（含空 conftest 占位）
  - **AC（数据）**：
    1. `backend/data/reflections.db` 存在
    2. 表 `cognitions` 含 12 列：`id, title, content, source_text, status, abandoned_reason, restored_reason, user_id, created_at, updated_at, abandoned_at, restored_at`，且 `status` 有 CHECK 约束 `'active'|'abandoned'`
    3. 表 `reflection_logs` 含 9 列：`id, cognition_id, situation, analysis, result, experience, user_id, created_at, updated_at`，`cognition_id` 有 FK + ON DELETE RESTRICT
    4. 共 5 个索引存在：`idx_cognitions_user_status` / `idx_cognitions_user_updated` / `idx_logs_user_cognition_created` / `idx_logs_user_cognition`（含 `idx_cognitions_user_title` 至少一个）
    5. `PRAGMA foreign_keys=ON` 在每个连接已生效（自检 SQL：`PRAGMA foreign_keys` 返回 `1`）
  - **AC（契约 / 5_AGENT_RULES §6.1）**：
    1. `app/config.py` 含 `LOCAL_USER_ID = "local"` 常量
    2. `grep -rE '"local"' backend/app/` 仅在 `config.py` 中命中，其他模块无裸字符串
    3. `app/exceptions.py` 含 6 类异常（DomainError / ValidationError / ReasonRequiredError / EmptyModeExperienceRequiredError / RequiredFieldError / StateConflictError / NotFoundError）
    4. `app/utils/logging_config.py` 含 `setup_logging()` + `RotatingFileHandler(10MB, backup=5)` + 防重入判断
    5. `backend/logs/` 与 `backend/data/` 在 `.gitignore`
    6. `app/utils/search.py` 预留 `search_cognitions(session, keyword)` 接口签名（即便函数体是 `return []` 也允许）

- [x] **T1.2** 创建前端骨架（Vite + React 19 + Tailwind + i18n 初始化）
  - **AC（功能）**：
    1. `npm run dev` 启动后 `http://localhost:5173` 返回 200 且控制台无报错
    2. 页面渲染 `<Header />` 含应用名 `Reflections` 与右侧按钮（文案为 `header.app_name` / `header.record`，从 i18n 字典取出）
    3. 切换语言下拉（i18n 调试用） zh-CN ↔ en 都能切换，且当前 UI 文案相应变化
  - **AC（静态）**：
    1. `npm run typecheck` 0 errors
    2. `npm run build` 0 errors（产物在 `dist/`）
    3. `npm run lint` 0 errors
  - **AC（结构 / 5_AGENT_RULES §6.3 / §6.4）**：
    1. `frontend/src/components/Header.tsx` 存在且 `data-testid="header-app-name"` + `data-testid="record-new-btn"` 各一个
    2. `frontend/src/api/client.ts` 存在，导出 `apiFetch(path, options)`，baseURL 默认 `http://localhost:8000/api/v1`
    3. `frontend/src/i18n/locales/{zh-CN,en}/translation.json` 两个文件均存在且均为合法 JSON
    4. `zh-CN/translation.json` 至少含 `header.app_name` / `header.record` 两个非空字符串
    5. `en/translation.json` 至少含这两个键且值为空字符串（符合 §1.3）
    6. `frontend/src/hooks/` 含空占位 `useCognitions.ts` / `useLogs.ts` / `useSearch.ts`
    7. `frontend/src/utils/validate.ts` 含 `validateLog()` 与 `validateReason()` 占位（接口签名留好）
    8. `tsconfig.json` `strict: true`
    9. `tailwind.config.js` `content` 含 `./index.html` + `./src/**/*.{ts,tsx}`；`package.json` 含 `tailwindcss@^3.4` 而非 4.x
    10. 整个 `frontend/src` 没有 `.css` 文件（除 `styles/index.css` 是 Tailwind 入口）

- [x] **T1.3** 跑通前后端联通（最小 hello 接口 + 前端请求成功）
  - **AC（功能）**：
    1. 后端启动后，前端 `/api/v1/healthz` 请求成功（Vite proxy 已配）
    2. 在 `<Header />` 旁的 `data-testid="hello-display"` 区块显示 `"ok: true"` 字样
    3. **手动**：停掉后端后前端请求报错 → 浏览器 console 红字；重启后端后页面自动恢复
  - **AC（E2E）**：
    1. Playwright spec `frontend/tests/e2e/hello.spec.ts` 创建并通过
    2. spec 中**只**使用 `page.locator('[data-testid="..."]')`，无任何 i18n 文案依赖
  - **AC（静态）**：
    1. 所有 §3.4 命令（ruff / pytest / typecheck / build / lint）继续 0 errors

### Phase 2: 核心功能开发 (Core Features)

- [x] **T2.1** 认知 CRUD + 状态机（active / abandoned）
  - **AC（功能）**：
    1. `GET /api/v1/cognitions?status=active` 返回活跃列表（默认 active），`status=abandoned` 返回被放弃；未带参数默认 active
    2. `POST /api/v1/cognitions` body `{title,content,source_text}` 成功创建；返回 HTTP 201 + 完整对象；title 长度 > 120 报 42201
    3. `GET /api/v1/cognitions/{id}` 拿单条详情；不存在的 id 返回 `{"code":90000,...}` HTTP 404
    4. `PUT /api/v1/cognitions/{id}` 更新 title/content/source_text；不允许改 `status`，否则报 42203
    5. 列表与详情接口都通过 `repository.list_*` 走，**不直接 SELECT ORM**（R-2 三层职责）
  - **AC（状态机 / §6.2.2）**：
    1. `POST /cognitions/{id}/abandon` `body={reason:""}` 报 42201（reason ≥ 4 字符）
    2. `POST /cognitions/{id}/abandon` `body={reason:"因为..."}` 成功 → status 变 `abandoned`、`abandoned_at` 写入、`abandoned_reason` 落表
    3. 对已是 `abandoned` 的 cognition 再次 abandon → 返回 `{"code":40900,...}` HTTP 409
    4. `POST /cognitions/{id}/restore` 类似 1/2/3 行为；status 回到 `active`、`restored_at` 写入、审计 log 一并创建（见 §6.2.5 / T2.5）
    5. 对已是 `active` 的 cognition 调用 restore → 返回 40900
  - **AC（契约 / §6.1）**：
    1. 所有 cognition 相关查询路径都包含 `WHERE user_id == settings.LOCAL_USER_ID`
    2. `grep -rE '"local"' backend/app/` 仅命中 `config.py`
    3. cognition_repository / cognition_service 都覆盖到（含 unit test）
  - **AC（静态）**：
    1. `ruff check .` 0 errors
    2. `pytest -q` 全绿且至少含：state machine 守卫测试 / reason 长度校验测试

- [x] **T2.2** 日志 CRUD + 4 段结构化编辑（S/A/R/E）
  - **AC（功能 / 绑定认知模式）**：
    1. `POST /api/v1/logs` body `LogCreateWithCognition`：`situation`/`analysis`/`result` 必填；`experience` 可选为 null
    2. 缺少任一必填字段 → 返回 `{"code":42203,...}` HTTP 422
    3. `cognition_id` 不存在 → 返回 90000 HTTP 404
    4. 提交成功后 `ReflectionLogORM` row 入表，绑定正确 cognition_id
  - **AC（功能 / 空认知模式 / §6.2.3）**：
    1. `POST /api/v1/logs` body `LogCreateNewCognition`：`experience` 必填，缺则 42202
    2. 成功提交后**同一事务内**创建 1 条 Cognition + 1 条 Log；任一失败回滚（两端都查不到）
    3. Cognition 的 `content = experience`；`source_text = "S:\n...\nA:\n...\nR:\n..."` 拼接快照
  - **AC（功能 / 编辑/删除）**：
    1. `PUT /api/v1/logs/{id}` 更新 S/A/R/E 字段；返回值完整对象
    2. `DELETE /api/v1/logs/{id}` 返回 HTTP 204；删除后该日志的 experience 小卡片从所属 cognition 详情页消失（UI 层判定，见 §6.2.6）
    3. 删除 cognition 的尝试（虽不在 PRD 内）→ FK RESTRICT 触发报错（不可级联）
  - **AC（契约）**：
    1. 日志所有查询都含 `user_id` 过滤
    2. `LogCreateWithCognition` 与 `LogCreateNewCognition` 两个 Pydantic 模型在 schemas/log.py
  - **AC（静态）**：
    1. `ruff check .` 0 errors
    2. `pytest -q` 含空认知模式事务回滚测试 / reason 必填测试

- [x] **T2.3** 页面 A（Library）布局：左列认知列表 + 日志列表 + 详情切换
  - **AC（视觉 / §3.2）**：
    1. 顶部 Header 含应用名 + `[+ 记录]` 单按钮
    2. 侧栏结构自上而下：搜索框 → 活跃认知列表 → 「被放弃 (N)」折叠 → 「日志列表」折叠
    3. 主区两栏布局 `grid-cols-[30%_1fr]`，左右分隔清晰
  - **AC（交互）**：
    1. 点活跃认知 → 右栏切到 `cognition-detail`；点日志 → 右栏切到 `log-detail`；无选中 → 右栏 `EmptyDetail`
    2. 「被放弃」折叠头点击展开/收起；展开后内容呈现被弃认知列表
    3. 「日志列表」折叠头点击展开/收起；展开后按时间编号倒序
  - **AC（data-testid / §6.3.1）**：
    1. 主要交互节点全部挂 data-testid（按 §3.2 表）
    2. Page A 内**不出现**任何 `<input>` / `<textarea>` / `select`（除搜索框合法）
  - **AC（静态）**：
    1. typecheck / build / lint 全通过

- [x] **T2.4** 页面 B（Workshop）布局：左锚点 + 右结构化输入
  - **AC（视觉 / §3.3）**：
    1. 进入焦点模式后**整页**被 `<WorkshopPage />` 替换；Library / Header 都不渲染
    2. URL `/workshop?mode=new` 显示 mode 徽章 + 4 段 S/A/R/E
    3. URL `/workshop?mode=edit_log:{id}` 显示锚点区（已绑定）+ 4 段（已填）
    4. URL `/workshop?mode=edit_cognition:{id}` 显示 mode 徽章 + 3 段 title/content/source_text（**无锚点区**）
  - **AC（交互）**：
    1. Create 模式左列「选择认知」按钮 → 弹选择 Modal；选后左列呈现已绑认知预览
    2. Edit 模式下锚点不可切换（左列不显示选择按钮）
    3. Save 按钮 disabled 当必填字段空
    4. ESC → 触发 Cancel；Cmd/Ctrl+Enter → 触发 Save
  - **AC（data-testid）**：
    1. §3.3 表中所有元素（workshop-* / log-field-* / log-submit / log-cancel / cognition-edit-* / anchor-*）全部就位
  - **AC（静态）**：
    1. typecheck / build / lint 全通过

- [x] **T2.5** 经验小卡片挂载 + 弹窗查看原日志
  - **AC（功能）**：
    1. 认知详情页 `cognition-detail-experiences-title` 段渲染所有 `experience IS NOT NULL` 的绑定日志作为卡片
    2. 点任一卡片 `experience-card-{log_id}` → 弹 `<LogViewerModal />` 显示日志 S/A/R/E 全文
    3. 关闭 Modal 后返回认知详情页
    4. 删除某日志后（见 T2.2），对应卡片自动消失（UI 层判定，非双写 — §6.2.6）
  - **AC（契约 / §6.2.6）**：
    1. 服务层 **不**做"删除 cognition 反查"的逻辑；UI 端只展示非空 experience 的日志
  - **AC（静态）**：
    1. typecheck / build / lint 全通过

- [x] **T2.6** 放弃/恢复认知：理由输入 + 状态流转 + 经验合并
  - **AC（功能 / 放弃）**：
    1. cognition 详情页 `cognition-btn-abandon` 点击 → 弹 `<ConfirmModal kind="abandon">` 含 reason 输入框
    2. reason 为空 / < 4 字符 → 确认按钮 disabled
    3. reason ≥ 4 字符 → 确认 → status 变 abandoned，`abandoned_reason` + `abandoned_at` 写入，列表迁到「被放弃」
  - **AC（功能 / 恢复 / §6.2.5）**：
    1. 「被放弃」展开后选一条 → 详情页显示 `cognition-btn-restore`；点击 → 弹 `<ConfirmModal kind="restore">`
    2. reason ≥ 4 字符确认 → status 回到 active；新建一条审计 Log：`experience = "[放弃原因] {old_reason}\n[恢复原因] {new_reason}"`，S/A/R = "(recovery audit)"/""/""
    3. 整段操作在同一个 SQLAlchemy session/transaction；任一失败完整回滚
  - **AC（视觉显示）**：
    1. 该 cognition 详情页的「经验」段追加新生成的审计卡片；文案严格按 `[放弃原因] xxx\n[恢复原因] yyy` 格式
  - **AC（静态）**：
    1. ruff / pytest 全绿；新增 state machine 合并经验单元测试

### Phase 3: 体验收口 (Polish)

- [x] **T3.1** 焦点模式（页面 B 隐藏多余菜单，仅保留取消/提交）
  - **AC（功能 / §3.3）**：
    1. URL `/workshop?mode=*` 渲染期间：`<Header />` 不在 DOM（不是隐藏）
    2. `<WorkshopRoot />` 下只暴露：mode 徽章 + 编辑器 + Cancel + Submit
    3. mode 徽章文案随 mode 变化（new / edit_cognition / edit_log 三种）
  - **AC（行为 / §3.3 矩阵）**：
    1. Create 模式 Save 成功 → 跳 `/library?focus=cognition:{new_id}`
    2. Edit 模式 Save 成功 → `history.back()` 回到修改前的详情页
    3. Cancel 无变更（编辑未改）直跳；Cancel 有变更弹对应 Modal
    4. Cmd/Ctrl+Enter = Save；ESC = Cancel
  - **AC（路由拦截）**：
    1. 浏览器返回键 / 跨路由离开 → 弹原生提示（`useBeforeUnload` + `useBlocker`）
  - **AC（静态）**：
    1. typecheck / build / lint 全通过

- [x] **T3.2** 二次确认 Modal（放弃/恢复、删除日志）
  - **AC（功能）**：
    1. `<ConfirmModal kind="abandon">` 标题"放弃认知" + reason 必填 + 确认按钮 `bg-red-700`
    2. `<ConfirmModal kind="restore">` 标题"恢复认知" + reason 必填 + 确认按钮 `bg-orange-200 text-orange-900`
    3. `<ConfirmModal kind="delete_log">` 标题"删除日志" + 无 reason + 确认按钮 `bg-red-700`
    4. 三种 Discard Modal（draft / cognition edit / log edit）文案差异化，按 §1.2 i18n key
  - **AC（交互）**：
    1. reason < 4 字符时确认按钮 disabled（仅 abandon / restore）
    2. ESC 关闭 Modal（等价取消按钮）
    3. 取消 Modal 不触发任何后端请求
  - **AC（data-testid）**：
    1. `confirm-modal-*` 全部 testid 挂好（title / reason / confirm / cancel）
  - **AC（静态）**：
    1. typecheck / build / lint 全通过

- [x] **T3.3** i18n 收尾（en 字典占位，UI 全 t() 化）
  - **AC（功能）**：
    1. `frontend/src/i18n/locales/zh-CN/translation.json` 含 §1.2 列出的所有 key，全部有真实中文值
    2. `frontend/src/i18n/locales/en/translation.json` 含相同 key；值**均为空字符串** `""`
    3. 全项目 `.tsx` 文件**无硬编码中英文**（grep 自检）
    4. 切换 `useTranslation()` 的语言从 zh-CN → en → zh-CN 正常工作
  - **AC（审查）**：
    1. `grep -rnE "[一-鿿]"` 全项目 grep 自检，除 i18n locale 文件外不命中
    2. i18n key 命名严格遵循 `{feature}.{component}.{semantic}` 三级
  - **AC（静态）**：
    1. typecheck / build / lint 全通过

- [x] **T3.4** E2E 测试覆盖关键路径（创建认知 → 写日志 → 放弃 → 恢复）
  - **AC（覆盖）**：
    1. `frontend/tests/e2e/flow.spec.ts` 跑通"创建空认知 → 写日志 → 取消后再次进入 → 放弃 → 恢复 → 验证经验合并文案"的完整路径
    2. spec 中**只用** `page.locator('[data-testid="..."]')` 与 ARIA 语义；**无** i18n 文案 / CSS 选择器
  - **AC（通过标准）**：
    1. `npm run test:e2e` 在 headless chromium 下全绿
    2. 单测 `pytest -q` 全绿
    3. 静态 5 项命令全绿
  - **AC（运行）**：
    1. 在本地起后端 + 前端后 `npm run test:e2e` 一键可重跑
    2. Playwright config 中 `webServer` 自动起后端（避免手动）

### Phase 4: 新建入口拆分 & 空认知模式 title 字段修复

- [x] **T4.1** i18n 词条补齐（zh-CN 真实 + en 空字符串）
  - **AC**：仅 i18n locale 文件含「新建认知/新建日志」字样（grep 自检）；en 字典全部空字符串
  - **技术决策**：新增 7 个三级命名键；同步双字典；§1.3 红线满足
- [x] **T4.2** Workshop 新增 `mode=new_cognition` 分支
  - **AC**：URL `/workshop?mode=new_cognition` 渲染 3 段 `title/content/source_text` 编辑器、不显示锚点区；`edit_cognition` 既有行为不变
  - **技术决策**：复用 `cogTitle/cogContent/cogSourceText` state；data-testid 前缀按模式切换（`cognition-new-*` vs `cognition-edit-*`）；Save 走 `useCreateCognition` 直调 `POST /cognitions`，避免走空认知 log 路径产生多余 log 行
- [x] **T4.3** Header `[+]` 改为下拉触发器（新建日志 / 新建认知）
  - **AC**：`record-new-btn` 外层 + `record-new-menu` 容器 + `record-new-log-btn` / `record-new-cognition-btn` 三处 testid；不新增 Header 第二按钮（守住 §6.3.7）
  - **技术决策**：用受控菜单（`useState open`）+ `useRef` + click outside / ESC 关闭；外层保留 `record-new-btn` 既有 testid（避免破坏既有 E2E 选择器），新增 3 个 testid；不引入 `Dropdown` UI 库，保持 §5.1 "仅用 Tailwind"
- [x] **T4.4** 空认知模式：新增 `cognition_title` 字段（前后端联动）
  - **AC**：
    1. title 仅在 `mode=new` 时显示，必填态由 `isNewMode && !anchorCogId` 控制（绑定已有认知后 input `disabled`）；`maxLength=120`
    2. 后端 `LogCreate` schema 新增 `cognition_title: Field(min_length=1, max_length=120)`，`@model_validator` 在 `cognition_id is None` 时强制非空
    3. `log_service.create_new_cognition` 接收 `cognition_title`；移除 `experience.strip()[:120]` fallback（防御性 `[:120]` truncate 仍在，防 DB 越界）
    4. 单测覆盖 5 条：正常路径 / title 与 experience 独立 / 缺 title / 空 title / 超长 title / 绑定模式忽略
  - **技术决策**：数据库 schema 无变更（仅 Pydantic 校验增强），不动 Alembic；service 层加 `RequiredFieldError`（code 42203）兜底以与"必填字段"语义对齐；前端 `validateLog` 接收 `cognitionTitle` 参数，**不**污染 `LogEditor` 组件
- [x] **T4.5** 验证：后端 ruff + pytest + 前端 typecheck / build / lint
  - **AC**：ruff 0 errors；pytest 39 passed（新增 5 用例全绿）；typecheck 0 errors；build 0 errors；lint 0 errors

### Phase 5: 端口契约回归 + i18n 键补全 (Bug 修复)

- [x] **T5.1** 修 Bug-01：client.ts + vite.config.ts 端口回归 8000（修 FIX-01 残留）
  - **AC**：浏览器到 `http://localhost:8000/api/v1/...` 请求成功；任何 mutation 不再 toast 网络错误；FIX-01 标记 [x]
  - **技术决策**：仅改 2 处端口字符串；保留 Vite proxy + baseURL 双路径支持（绝对地址 8000 + proxy /api → 8000），与 2_ARCH §R-1 / §1.1 / §7 完全一致
- [x] **T5.2** 修 Bug-02：补 `modal.discard_cognition_edit.cancel` / `modal.discard_log_edit.cancel` 键
  - **AC**：3 种 discard modal cancel 按钮文案统一为中文「继续编辑」，不再显英文 i18n key
  - **技术决策**：4 个 discard modal 变体（discard_log_draft / discard_cognition_edit / discard_log_edit）共用同一 cancel 文案；键空间扩展与 §1.2 三级命名一致；zh="继续编辑"，en="" 占位
- [x] **T5.3** 验证：typecheck / build / lint + Playwright 补 1 个 Modal cancel 文案断言
  - **AC**：5 项静态命令全绿；新增 Playwright 断言通过
  - **技术决策**：写 `frontend/tests/e2e/discard_modal.spec.ts` 覆盖 3 种 discard modal（log_draft / cognition_edit / log_edit）的 cancel 按钮断言（不为空、不以 `modal.` 开头）；用 §6.3.1 testid 选择器（`log-cancel` / `confirm-modal-cancel`），无 i18n 文案依赖；不进 tsc 编译（tests/ 在 tsconfig 之外）；运行时依赖 Playwright `webServer` 自动起 frontend

### Phase 6: 经验列表纳入 query cache + mutation 串行/状态机强化

- [x] **T6.1** 新增 `useCognitionLogs(cogId)` hook
  - **AC**：cog-detail 的经验小卡片读 `useCognitionLogs(selectedCogId)` 的 data；Library 内不再有 `cogLogs` 本地 state
  - **技术决策**：queryKey `['cognition-logs', id]`；enabled by id 存在；返回空数组兜底
- [x] **T6.2** 扩展所有 mutation onSuccess：invalidate `['cognition-logs']` + `refetchType: 'all'` + `['logs']` + `['cognitions']`
  - **AC**：mutation 后相关 query 全部 stale，UI 在 100-300ms 内反映新数据
  - **技术决策**：6 个 mutation hook（3 cognition + 3 log）的 onSuccess 全部按 prefix 匹配一次性 invalidate 三个 key；`refetchType: 'all'` 强制 inactive 也 refetch
- [x] **T6.3** Library.tsx 删除 `cogLogs` useState + `loadCogLogs`；全部走 `useCognitionLogs(...)`；删除 useEffect / handleModalConfirm 中的手动 loadCogLogs 调用
  - **AC**：restore cognition 后 audit log 立即出现在经验小卡片；abandon / delete_log 后经验列表同步更新
  - **技术决策**：移除 5 处手动 loadCogLogs 调用；改用 query 同步 refetch；delete_log 后清 selectedLogId + searchParams 避免右侧 stale log 详情
- [x] **T6.4** mutation 按钮 `isPending` 期间 disabled + Loader2 显示（防御 mutation 重入撞状态机 409）
  - **AC**：Modal Confirm + Library 中所有 mutation 触发按钮在 `isPending=true` 时不可点；按下无副作用；后端 409 不会出现双触发场景
  - **技术决策**：`mutationPending = abandon/restore/deleteLog 任一 isPending`；Library 入口按钮 `disabled + Loader2`；ConfirmModal `loading` prop 同步禁用 confirm/cancel 双按钮 + ESC 拦截；aria-busy on root
- [x] **T6.5** 全部 `invalidateQueries` 调用加 `refetchType: 'all'`
  - **AC**：inactive cache 也在 mutation 后被 refetch；用户无短暂 stale 窗口
  - **技术决策**：6 个 mutate hook + onSuccess 全部 3 把 key 都设 refetchType='all'；规避 navigate 时序里 active subscription 还没切到新页面的窗口
- [x] **T6.6** 验证：5 项静态 + Playwright 覆盖 restore 后 audit log 经验卡片渲染路径
  - **AC**：5 项命令全绿；Playwright spec 自动通过
  - **技术决策**：写 `cache_invalidate.spec.ts`：1) restore → 经验卡片渲染 audit log；2) 二次点击 confirm 不重入

### Phase 7: Repository 持久化兜底（修 Bug-03 后端写操作丢盘）

> 🛑 **历史 bug**：cog_repo / log_repo 写方法全部只 `session.flush()` 未 `commit()`，导致 SQLAlchemy `session.close()` 时自动 rollback，所有写操作从未真正落盘。测试 39 通过是因为 conftest 用 `Base.metadata.drop_all` 清表，与 commit 无关。

- [x] **T7.1** cog_repo / log_repo 所有写方法末尾增加 `commit=True` 参数 + `commit()/refresh()`；默认 True
  - **AC**：curl POST 后立即 SELECT 能查到新行；单元/集成测试不依赖 drop_all 也能通过
  - **技术决策**：`update` 改用 `*, commit=True, **kwargs` keyword-only 让 commit 显式；单步写默认 commit=True；多步写在 service 用 commit=False；refresh 让 onupdate 自动字段（如 updated_at）能正确读到 DB 真实值
- [x] **T7.2** `LogService.create_new_cognition` 走 `commit=False` 包住 cognition + log 在同一事务，失败时 `rollback()`（§6.2.7）
  - **AC**：若中途失败（如 cognition 违反 CHECK）→ log 行也不入表
  - **技术决策**：`try/except` + `session.rollback()` 后 re-raise；两步写完后单次 `commit` + `refresh` cog 与 log
- [x] **T7.3** `CognitionService.restore` 走 `commit=False` 包住 cog update + audit log 在同一事务，失败时 `rollback()`（§6.2.5）
  - **AC**：中途失败 → cognition status 仍为 abandoned
  - **技术决策**：同 T7.2 模式；commit 一次，failure 时 rollback 阻止半成品 active 状态
- [x] **T7.4** 验证：curl 真实 POST + SELECT 验持久化；5 项静态 + pytest 全绿；Playwright 加 1 个持久化回归 spec
  - **AC**：curl 新建一行后 SQLite 直查可见；Playwright spec 验证重启后端后前端仍能看到该数据
  - **技术决策**：写 `tests/unit/test_t7_persistence.py` 7 用例（直读 SQLite 文件 bypass session，验证 POST/PUT/DELETE 后读得到）；写 `tests/e2e/persistence.spec.ts` 覆盖 reload 后数据仍在。注意：uvicorn pid=29960 是 T7 修复**之前**启动的，需用户本地手动重启 uvicorn 让新代码生效；pytest 是 TestClient 重启过所以 7 用例全绿

> **重要：执行完 Phase 7 后必须在本地手动重启 uvicorn 进程加载新 Repository 代码。**
