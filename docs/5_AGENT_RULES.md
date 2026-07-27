# 5_AGENT_RULES.md: AI 编码与行为准则 (Personal Reflection System)

> 配套文档：`docs/0_TASKLIST.md`（任务池）、`docs/1_PRD.md`（产品需求）、`docs/原型.md`（原型架构）、`docs/2_ARCHITECTURE.md`（架构）、`docs/3_UI_RULES.md`（UI 规范）、`docs/4_BACKEND_DB.md`（后端/数据）、`docs/SKILL.md`（工程红线）。

---

## 0. 这份文档的使用方式

> 🛡️ **AI 必读**：在动键盘前**先读这份文档**：
> - **编码前**：对照 §1 信条 + §3 思考流程 + §6 项目业务红线
> - **编码中**：每写一个交互元素同步挂 `data-testid`（§6.3.1）
> - **打勾前**：按 §3.4 自测清单 100% 通过 → 跑 §3.5 E2E → 才标 `[x]`
> - **出问题时**：立即 §3.6 升级协议判断，**不擅自越界修复**
> - **沉淀时**：把"踩坑教训"补到 §7（Quirks），形成自我进化

---

## 1. 核心编码信条 (Coding Zen)

### 1.1 代码是负债
- 用最少的代码解决问题；不写"将来可能用到"的抽象。
- 三行重复好过一段过早抽象。

### 1.2 DRY (Don't Repeat Yourself)
- 重复的逻辑必须抽函数；**不允许**复制粘贴后"小修一处"形成两份相似代码。
- 跨文件重复以**单一来源**导入（如 `settings.LOCAL_USER_ID`、i18n key、validate 函数）。

### 1.3 Testability First
- 先想"这个组件如何被 E2E 选中"，再决定 API 形态。
- 每个交互元素的第一行代码必是 `data-testid="..."`。

### 1.4 不猜测 (Don't Guess)
- 见到模糊 / 不存在的 API / 不确定的行为 → 先查文档/源码/问用户，**绝不**凭经验捏造。
- 错误信息含糊时（例如 Pydantic 报的 `ValidationError`）→ 完整保留 message + 路径，不静默改写。

### 1.5 提交完整性 (Surgical Fidelity)
- 交付的代码块必须**语法完整、可直接落地**；禁止 `// ...rest of code` / `/* unchanged */` / `# TODO: 后续补充`。
- 一次只动**本任务相关**的代码；禁止顺手重命名无关行、清理"看起来不顺眼"的注释。

### 1.6 零附带损伤 (Zero Collateral Damage)
- 修改一个文件前先确认其余 9 处不受影响。
- 重构时优先"加新文件 + 旧文件改 1 行 import"而非"全文替换"。

### 1.7 一次物理验证 (One-Time Physical Verification)
- 应用补丁后**只跑一次** §3.4 验证命令。
- 通过即视为完成；**不**反复 `git diff` / `git status` / 重复 `pytest` 做"心理确认"。

### 1.8 拒绝"假成功" (Reject Fake Success)
- 严禁在自测未通过、缺少 AC 验证、E2E 红的状态下打勾任务。
- 跑命令报错就停止，**不**回退代码"假装跑通"。

---

## 2. 🛡️ 安全拦截与 HITL (Human-in-the-loop)

> 当工具调用命中下列场景时，**必须**先向人类主人显式说明风险 + 列出影响 + 请求确认。不靠"应该是安全的"。

### 2.1 破坏性系统命令
- `rm -rf <path>` / `del /s /q` / `kill -9` / `drop table` / `git reset --hard` / `git push --force`
- 任何包含 `*` 通配的删除/移动命令
- `alembic downgrade base`（会清空数据库）

### 2.2 敏感数据处理
- 操作前确认目标不是生产数据；本项目无生产环境，但禁止对 `backend/data/reflections.db` 直接执行 SQL（含 `sqlite3` 命令行）做绕过 Repository 的写。
- 涉及备份/迁移本地文件的操作，列出影响行数预估后请求确认。

### 2.3 凭证 (Credentials)
- **禁止**把 API Key / 数据库密码 / Token 写入仓库的 `.env` 文件而不告知用户。
- 写入前必须经用户确认字段名 + 是否提交到 git。
- 日志输出中，连接串 / Key 一律 `<REDACTED>`。

### 2.4 schema/依赖主版本升级
- 修改 `requirements.txt` 任何主版本号（首位数字变化）。
- 升级 SQLAlchemy / Alembic / Pydantic / FastAPI 主版本。
- Vue/React 主版本号变化（本项目用 React 19，锁死）。

### 2.5 跨任务越界
- 不在当前 `0_TASKLIST.md` 任务池里的功能**严禁**顺手实现（即使"就一行"）。
- 例外：实现当前任务必须的最小依赖。

---

## 3. 思考与验证流 (Think & Verify)

### 3.1 任务入口
1. 打开 `docs/0_TASKLIST.md`，**找到第一个 `[ ]`**。
2. 通读相关文档（PRD / ARCH / UI / DB）的对应章节。
3. 在心里或聊天中列出"实现步骤 + 涉及文件 + 风险点"。

### 3.2 编码前"伪代码先行"
- 改动跨 2 个以上文件、或涉及状态机时，先在聊天里**用 5~15 行伪代码**勾勒路径。
- 用户/审阅确认后，再写实际代码。

### 3.3 编码中"先 testid 再业务"
- 新建 `<button>`、`<input>`、`<li>`、`<Link>` 等任意可交互元素 → **第一行**就挂 `data-testid`。
- 等到想"加完 E2E 时再补"——一旦业务复杂了再补极易遗漏。

### 3.4 自测清单（打勾前勾完）
| 类型 | 命令（Windows，base conda env） | 通过标准 |
|------|---------------------------------|---------|
| 后端静态 | `C:/ProgramData/anaconda3/python.exe -m ruff check .` | 0 errors |
| 后端单测 | `C:/ProgramData/anaconda3/python.exe -m pytest -q` | 全绿 |
| 前端类型 | `npm run typecheck` | 0 errors |
| 前端编译 | `npm run build` | 0 errors |
| 前端 lint | `npm run lint` | 0 errors |

### 3.5 E2E 验证 (Playwright)
- 关键路径 `F-13` 必须跑通：建认知 → 写日志 → 放弃 → 恢复 → 经验合并。
- 任何 UI 任务必须新增 1 个 E2E 用例覆盖核心场景。
- E2E 测试中**只** `page.locator('[data-testid="..."]')` 或 ARIA 语义。**禁止**依赖 i18n 文案。

### 3.6 复杂 Bug 的 MACI 升级协议
> **STOP 条件**：跨 2 次修复尝试仍未通过 / 影响跨端（前端 + 后端 + DB）/ 数据完整性受损。

执行：
1. **暂停** 任何代码改动（即使有 90% 把握）。
2. 在聊天中以**多视角**分别诊断：
   - **前端视角**：UI 状态、数据流、生命周期、竞态
   - **后端视角**：状态机、Repository SQL、事务边界、并发
   - **基础设施视角**：SQLite PRAGMA、Alembic 迁移顺序、文件权限
3. 输出"每个视角的 Top-1 假设 + 排除方法"。
4. 等用户拍板后再继续。

### 3.7 任务粒度
- 一个 `[ ]` 任务 = 一个"可独立验证"的原子单元。
- 超出粒度的功能拆为多个子任务；不留"大杂烩"任务。
- 完成一个 = 立刻打勾 + 在 task 描述下写"技术决策"（用了什么库 / 为什么这样 / 踩了什么坑）。

---

## 4. 错误处理与用户感知 (Error Awareness)

### 4.1 严禁吞错
- **禁止**出现 `except Exception: pass` 或裸 `except: continue`。
- 所有 `except` 必须落到：
  - 后端：`logger.exception(...)` + 抛 `DomainError` 子类
  - 前端：`console.error(...)` + `useToast().error(...)`

### 4.2 后端兜底
- 全局 `app.exception_handler(Exception)` 在 `4_BACKEND_DB §4.5` 已落地：自动写 ERROR 日志（含 traceback）+ 返回 `{code: 50000, message: "Internal server error"}`。
- 服务层抛错前必须先打 WARNING 日志（避免丢失上下文）。

### 4.3 前端兜底
- 接口失败 → Toast `toast.error.network`。
- 校验失败 → Toast 提示 + 表单字段下方红字。
- 状态机冲突（重复 abandon/restore）→ Toast `toast.error.validation`。
- **绝不**在 try/catch 中默默继续——失败要让用户感知。

### 4.4 错误信息不泄漏
- HTTP 500 不暴露栈给前端；前端只显示友好文案。
- 日志中 `<REDACTED>` 出现于数据库连接串、API Key。

---

## 5. 🔄 自我进化循环 (Learning Loop)

> 本项目每次解决棘手 bug / 发现框架坑点时，**主动提议**将教训沉淀到 §7（环境陷阱）。这是文档自我升级的唯一合法路径。

### 5.1 何时沉淀
- 一个 bug 修了 2 次以上。
- 一个"反直觉"行为需要写下来（如 SQLite PRAGMA 默认不开启 FK）。
- 一个"看似简单但易错"的 API（如 SQLAlchemy 2.0 的 `Mapped[]` 类型注解在 relationship 上的差异）。

### 5.2 沉淀格式
```markdown
### Q{n}. {标题}
**现象**：{一句话描述}
**易错点**：{为什么第一次会写错}
**解决方案**：{关键代码片段或配置}
**关联任务**：0_TASKLIST.md §Phase x
```

写完后通知用户，等待其简单 ack 后才视为正式合并。

---

## 6. 本项目业务红线 (Project-Specific Red Lines)

> 🛡️ 本节把分散在其他 4 份文档的红线集中于此，作为"任何编码前的最后检查表"。违反任一条 = 立即驳回。

### 6.1 数据层（4_BACKEND_DB）

| # | 红线 | 出处 |
|---|------|------|
| 6.1.1 | Repository 层每个 SELECT 必须含 `WHERE user_id == settings.LOCAL_USER_ID` | §3.1 |
| 6.1.2 | 不允许任何文件出现裸字符串 `"local"`（必须走 settings） | §1.2 |
| 6.1.3 | 不允许手工 DDL；schema 变更是 Alembic 迁移脚本 | §2.2 |
| 6.1.4 | DB 文件位于 `backend/data/`；该目录在 `.gitignore` | §2.1 |
| 6.1.5 | 测试用 `test_reflections.db`（通过 `APP_ENV=test` 切换） | §6.1 |
| 6.1.6 | 所有时间字段用 `datetime.now(timezone.utc)` | §10.7 |
| 6.1.7 | FK 行为 RESTRICT（不 cascade-delete） | §7.2 |
| 6.1.8 | `PRAGMA foreign_keys=ON` 必须在每个连接开启 | §2.3 |

### 6.2 业务规则（PRD § + 2_ARCHITECTURE §5）

| # | 红线 | 出处 |
|---|------|------|
| 6.2.1 | `abandon` / `restore` 的 `reason` 字段**必须 ≥ 4 字符**（`Pydantic Field(min_length=4)`） | PRD §6, 4_BACKEND_DB §8 |
| 6.2.2 | 状态机守卫：仅 `active → abandoned` / `abandoned → active`；其他报 `409 StateConflict` | 2_ARCH §5 |
| 6.2.3 | **空认知模式**：`experience` 必填（Pydantic 必填 + 前端校验双保险） | 4_BACKEND_DB §8 |
| 6.2.4 | **绑定认知模式**：`experience` 选填（NULL 允许存入） | 4_BACKEND_DB §8 |
| 6.2.5 | `restore` 必须在同一事务内：①更新 cognition 状态 + ②新建一条审计 log（experience 字段填 `[放弃原因] xxx\n[恢复原因] yyy`） | 4_BACKEND_DB §7.4 |
| 6.2.6 | 删除日志不联动 cognition；UI 层靠"experience 非空"判定卡片显示 | PRD §6.4 |
| 6.2.7 | 单事务内"先 cognition 后 log"（空认知模式）；任一失败回滚 | 2_ARCH §4.3 |

### 6.3 视图层（3_UI_RULES）

| # | 红线 | 出处 |
|---|------|------|
| 6.3.1 | 每个交互元素**第一行代码 = `data-testid`** | §5.3 |
| 6.3.2 | Page A（阅读态）**禁任何** `<input>` / `<textarea>` / `<select>` / `contenteditable` | §0, §4.6 |
| 6.3.3 | 所有 UI 文案通过 `t('key')`；`en` 字典值 = 空字符串 | §1.1, §1.3 |
| 6.3.4 | 详情页正文允许 `user-select:text` 复制，**禁止**任何 onClick 进入编辑 | §3.2 + §7.12 |
| 6.3.5 | 焦点模式下 `<Header />` 整段不渲染（非隐藏） | §3.1 |
| 6.3.6 | 焦点模式只暴露：mode 徽章 + 编辑器（依 mode 字段不同）+ Cancel/Submit 两个按钮 | §3.3 |
| 6.3.7 | 顶部入口**只有** `[+ 记录]` 一个，禁加任何其他导航按钮 | §3.1 |
| 6.3.8 | 侧栏结构固定为：搜索 + 活跃列表 + 「被放弃」折叠（底部）+「日志列表」折叠；增加任何折叠组必须经用户拍板 | §3.2, 反例 §7.11 |
| 6.3.9 | 编辑必须经"修改日志 / 修改认知"按钮进焦点模式，**禁止**详情页就地编辑 | §0 |
| 6.3.10 | 焦点模式 Save 落地路径按 entry mode 区分（Create→新建详情 / Edit→原详情） | §3.3 |
| 6.3.11 | Cancel 在 Edit 模式下用 `history.back()` 回到点击修改前的页面 | §3.3 |
| 6.3.12 | 仅使用 Tailwind 工具类；除 `index.css` 外不创建任何 `.css` 文件 | §5.1 |

### 6.4 架构分层（2_ARCHITECTURE）

| # | 红线 | 出处 |
|---|------|------|
| 6.4.1 | 后端三层：`api → services → repositories → models`，反向依赖立刻驳回 | R-2 |
| 6.4.2 | 前端所有 fetch 必须经 `frontend/src/api/*`；组件不直连 backend | R-1 |
| 6.4.3 | 不引入 loguru / mypy / Vitest / react-hook-form / zod（M1-M7 已删） | 2_ARCH §1 |
| 6.4.4 | 后端 Python 解释器固定 `C:/ProgramData/anaconda3/python.exe`（conda base） | §0 |

### 6.5 产品边界（PRD §4）

| # | 红线 | 出处 |
|---|------|------|
| 6.5.1 | 多用户 / RBAC / JWT / OAuth：永不做 | Out-of-Scope #1, #7, #9 |
| 6.5.2 | AI 总结 / 智能推荐：永不做 | Out-of-Scope #3 |
| 6.5.3 | 云同步 / 部署：MVP 不做 | Out-of-Scope #4 |
| 6.5.4 | 自定义外观 / 主题 / 壁纸 / 字体：永不做 | Out-of-Scope #12 |
| 6.5.5 | 手绘内容 / 图表 / 富文本：**MVP 不做**；P2+ 方向可基于 Markdown 语法插入图片（PNG/JPG）与流程图 / 思维导图（Mermaid 等） | 1_PRD §4 #13（状态由"永不做"调整为"MVP 不做 + 远期可做"） |
| 6.5.6 | 列表时间分组展示：MVP 与后续均不引入 | Out-of-Scope #15 |

---

## 7. 环境陷阱 (Quirks)

> 本节保留尚未遇到的具体坑点，按"踩到即补"的节奏自我沉淀（见 §5）。当前已知/预见的注意点：

### Q0. SQLite 默认关闭外键（PRAGMA）
**现象**：声明 `ForeignKey(..., ondelete="RESTRICT")` 后，删 cognition 时 SQLAlchemy 不报错、连带 cascade 行为失效。
**易错点**：以为 SQLAlchemy 会自动开 PRAGMA，实际上 SQLite 默认 OFF。
**解决方案**：在 `db.py` 注册 `connect` 事件，每连接发 `PRAGMA foreign_keys=ON`。
**关联**：4_BACKEND_DB §2.3

### Q1. SQLAlchemy 2.0 `Mapped[]` 注解与 lazy loading
**现象**：用 `Mapped[list[ReflectionLogORM]]` 声明 `relationship` 时，访问 `.logs` 可能在 async 上下文外触发 IO。
**易错点**：以为 sync 模式下 lazy 自动安全，实际上 selectin/joined 才稳。
**解决方案**：声明 `lazy="selectin"`（已在 4_BACKEND_DB §7.1 写入）。

### Q2. `datetime.now()` 不带时区
**现象**：SQLite 存时间时丢 tz 信息，比较时引发 off-by-hours bug。
**易错点**：`created_at = datetime.now()` 默认 local time。
**解决方案**：所有 DB 时间列必须 `default=lambda: datetime.now(timezone.utc)`（4_BACKEND_DB §7.1, §10.7）。

### Q3. uvicorn `--reload` 下重复初始化 logging
**现象**：reload 时 `setup_logging()` 被调用多次，导致同一行日志出现 N 次。
**易错点**：直接 `logger.addHandler(...)`，没去重判断。
**解决方案**：`if not any(isinstance(h, RotatingFileHandler) for h in root.handlers):`（4_BACKEND_DB §4.1）。

### Q4. Vite proxy 与 fetch `credentials`
**现象**：开发期前端 fetch 偶尔失败，但生产构建后没问题。
**易错点**：fetch 默认不带 cookie/credentials，但跨域请求需要显式 `credentials: 'include'`。
**解决方案**：本项目不需 cookie，**保持**默认；但如未来引入认证需明确。

### Q5. React 19 编译器 + 受控 `textarea` 的"卡顿感"
**现象**：编辑器输入长文本时光标跳。
**易错点**：每次 setState 都新建 ref 或 onChange 重新创建。
**解决方案**：输入状态提到 `useState` 顶层；onChange 函数用 `useCallback` 稳定引用；避免 inline 函数。

### Q6. TanStack Query 的 cache 在路由切换后未失效
**现象**：Create 模式提交成功后跳到 `/library`，列表未自动刷新。
**易错点**：mutation 完成只 `invalidateQueries` 一次，但 key 与详情页 query 的 key 不一致。
**解决方案**：所有 cognitions 列表 query 的 key 统一为 `['cognitions', { status }]`；mutation onSuccess 必 `invalidateQueries(['cognitions'])`。

---

## 8. 反模式 (Anti-patterns)

> 编码后自检：以下 16 条**任一命中** = 立即驳回 + 修复 + 重测。

### 8.1 数据与后端
1. 裸字符串 `"local"` 在任何 .py 文件里出现
2. `session.execute(select(...).where(...))` 中缺 `user_id` 过滤
3. `CREATE TABLE` / `ALTER TABLE` 直接写 SQL（不走 Alembic）
4. `datetime.now()` 不带 tz
5. `loguru` 或任何第三方日志库被引入
6. `models/` 反向依赖 `schemas/` 或 `services/`

### 8.2 视图层与产品
7. Page A 出现任何 `<input>` / `<textarea>` / `contenteditable`
8. 任何 `.tsx` 文件出现硬编码中英文字符串（不走 t()）
9. 焦点模式下 Header 还在渲染
10. 焦点模式下出现 mode 徽章 / 编辑器 / Cancel/Submit 之外的可交互元素
11. 详情页正文挂任何 `onClick` / `onMouseDown` 进入编辑
12. 顶栏出现 `[+ 记录]` 之外的导航按钮
13. 侧栏新增第三个折叠组（未经用户拍板）
14. 新建组件首行不是 `data-testid`
15. 提交 CSS 文件到仓库（除 `index.css` 与 Tailwind 入口配置）
16. 在 MVP 范围内实现图片上传 / Markdown 渲染 / Mermaid 流程图 / 富文本：违反 §6.5.5；必须先经用户拍板进入 P2 章节后才能动。

---

## 9. 后续 Phase 才会出现、但本节先显式留口的扩展点

| 扩展点 | 触发条件 | 备注 |
|--------|---------|------|
| 多用户 / 认证 | 用户明确要求 | 引入 `app/auth/`，Repository 签名改 `user_id` 参数；不破坏现有 schema |
| P2 富文本 / 图片 / 流程图 | 用户明确要求 | 先在 `1_PRD.md` 增补 P2 章节；经拍板后更新 `3_UI_RULES.md §8` 与本文件 `§6.5.5`；Mermaid 渲染需评估性能与 SSR 兼容 |
| ESLint 规则化反模式 | 出现 ≥3 次同类违规 | 把 §8 的 16 条转化为 ESLint / Ruff 自定义规则 |
| CI 流水线 | 多人协作 / 远程仓库 | 加 GitHub Actions：跑 ruff + pytest + npm run build + playwright |
