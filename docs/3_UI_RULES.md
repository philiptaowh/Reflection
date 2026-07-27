# 3_UI_RULES.md: UI 与设计规范 (Personal Reflection System)

> 配套文档：`docs/1_PRD.md`（产品需求）、`docs/原型.md`（原型架构）、`docs/2_ARCHITECTURE.md`（架构）、`docs/SKILL.md`（工程红线）。

---

## 0. 核心准则 (UI Principles)

| 准则 | 落地形式 |
|------|---------|
| **极简主义** | 留白充足；无装饰；只有内容、按钮、状态 |
| **Notion/Obsidian 风格** | 文本域自适应高度；标题层级靠字号而非颜色块 |
| **测试友好 (Testability)** | 所有可交互元素挂 `data-testid`；严禁依赖 i18n 文案/CSS 选择器 |
| **动态适配 (Adaptive UI)** | 列表/状态由后端 Schema 驱动，禁硬编码 |
| **可达性 (Accessibility)** | 所有交互可键盘到达（Tab/Enter/ESC）；图标按钮必须带 `aria-label` |
| **阅读/创作态硬隔离** | Page A 不允许任何 `<input>` / `<textarea>` / `contenteditable`；所有编辑动作必须进入焦点模式 |
| **无自定义外观** | 禁主题/皮肤/壁纸/字体切换（PRD §4 已锁） |

---

## 1. 🌍 国际化与本地化 (i18n Rules) - 强制红线

> 🛡️ **AI 必读**：本节是 UI 层的最强红线。违反一次，整次提交无效。

### 1.1 强制使用 `t('key')` 钩子
- 所有 UI 文案 **必须** 通过 `useTranslation()` 取自字典；严禁硬编码中英文字符串：
  ```tsx
  // ✅ 正确
  <button data-testid="log-submit">{t('workshop.submit.create')}</button>

  // ❌ 违规
  <button data-testid="log-submit">提交</button>
  <button data-testid="log-submit">Submit</button>
  ```

### 1.2 字典结构（强制 3 级命名空间）
- `frontend/src/i18n/locales/{zh-CN,en}/translation.json`
- 键名约定：`{feature}.{semantic}.{action}` 或 `{feature}.{component}.{semantic}`

完整键空间：
```
common.confirm / common.cancel / common.loading / common.discard

header.record        # 顶部 [+] 入口
header.app_name      # "Reflections"

library.title
library.search.placeholder
library.search.empty
library.section.active
library.section.abandoned_toggle    # "被放弃 (N)"
library.section.logs_toggle         # "日志列表"
library.empty                       # 无活跃认知
library.empty_logs                  # 无日志

detail.btn.edit_cognition / .edit_log
detail.btn.abandon / .restore
detail.btn.delete_log
detail.btn.view_related_logs
detail.btn.view_cognition           # 从日志详情跳到认知详情
detail.section.source
detail.section.experiences_title
detail.experience.empty
detail.experience.click_hint

workshop.mode_badge.new             # 顶部小徽章：新建/编辑
workshop.mode_badge.edit_cognition
workshop.mode_badge.edit_log
workshop.placeholder.cognition
workshop.placeholder.experience
workshop.placeholder.situation
workshop.placeholder.analysis
workshop.placeholder.result
workshop.placeholder.title
workshop.placeholder.content
workshop.placeholder.source_text
workshop.field.situation / .analysis / .result / .experience
workshop.submit.create
workshop.submit.save_cognition
workshop.submit.save_log
workshop.btn.cancel
workshop.toast.required_field
workshop.toast.new_cognition_requires_experience

modal.discard_log_draft.title / .body / .confirm / .cancel
modal.abandon.title / .reason_label / .reason_required / .confirm
modal.restore.title / .reason_label / .reason_required / .confirm
modal.delete_log.title / .body / .confirm

toast.success.create / .update_cognition / .update_log / .abandon / .restore
toast.error.network / .validation
```

### 1.3 MVP 交付要求
- **必须真实实现**：`zh-CN` 全部键 + 真实中文文案。
- **占位实现**：`en` 全部键 + 空字符串 `""`（不写英文，避免误导未来翻译者）。

### 1.4 字段值 (Situation / Analysis / Result / Experience) 的国际化
- 这 4 个字段是**用户原创的反思内容**，本身就是中文，**不经过 i18n**。
- 字段名标签（如"Situation (情况)"）走 i18n；字段值（用户填的内容）不翻译、不 trim、不改写。

---

## 2. 颜色、排版与图标 (Visuals)

### 2.1 主色板 — **方案 C：Warm Cream**

| 用途 | Tailwind 类 |
|------|-------------|
| 页面背景 | `bg-stone-50` |
| 卡片 / 面板 | `bg-white border border-stone-200` |
| 区块底色（次级容器、Modal 内部） | `bg-stone-100` |
| 列表分隔线 | `border-stone-200` |
| 主文字 | `text-stone-900` |
| 次要文字 | `text-stone-600` |
| 提示文字 / 占位 | `text-stone-400` |
| **主操作按钮** | `bg-stone-800 text-white hover:bg-stone-900` |
| 次操作按钮 | `bg-white border border-stone-300 text-stone-700 hover:bg-stone-100` |
| 列表项悬停 | `hover:bg-stone-100 cursor-pointer transition-colors` |
| 危险（删除日志 / 放弃认知的 Modal 主按钮） | `bg-red-700 text-white hover:bg-red-800` |
| 警告（恢复 Modal 主按钮，可逆操作） | `bg-orange-100 text-orange-900 hover:bg-orange-200` |
| Toast 成功底色 | `bg-green-50 border-green-200 text-green-800` |
| Toast 错误底色 | `bg-red-50 border-red-200 text-red-800` |
| 高亮（修改后详情页短暂 pulse） | `bg-yellow-100 animate-pulse`（一次后移除） |

> 📌 **备选方案 A（Notion 经典）文档已存档**；当 Warm Cream 上线后你觉得"太柔"想换冷静白，转 A 仅替换本表的颜色，组件结构不变。

### 2.2 排版
| 用途 | Tailwind 类 |
|------|-------------|
| 应用名（Header） | `text-base font-medium text-stone-700` |
| 区段小标题（"活跃认知"等） | `text-xs uppercase tracking-wide text-stone-500` |
| 列表项主文字 | `text-sm text-stone-900` |
| 列表项副文字（时间戳） | `text-xs text-stone-400` |
| 详情标题（H2） | `text-xl font-medium text-stone-900` |
| 内容正文 | `text-base leading-relaxed text-stone-800` |
| 卡片标题 | `text-base font-medium` |

- **不使用** emoji 当 UI 元素；如需装饰性图标，统一用 `lucide-react`。

### 2.3 图标库
- 仅 **`lucide-react`**：`BookOpen`、`Check`、`X`、`Search`、`Plus`、`Trash2`、`RotateCcw`、`FileText`、`PauseCircle`、`Pencil`（修改图标）、`ChevronDown` / `ChevronRight`（折叠头）、`Loader2`（loading）。
- 图标按钮必须带 `aria-label`，且内含图标尺寸统一为 `size={16}`。

### 2.4 间距与留白
- 卡片内边距：`p-4` / `p-6`
- 列表项间距：`space-y-1`（紧凑行）
- 区块间距：`space-y-6`
- 输入框垂直间距：`space-y-4`

---

## 3. 页面规范 (Page Specifications)

### 3.1 全局：顶部 Header `<Header />`

整个应用**只有顶部这一处"导航"**：

```
┌──────────────────────────────────────────────────────────┐
│ Reflections                            [+] 记录          │
└──────────────────────────────────────────────────────────┘
```

- 左侧：应用名 `header.app_name`（点击不触发路由，纯展示）。
- 右侧：`[+ 记录]` 按钮 = **唯一进入焦点模式的入口**。
- `data-testid`：`header-app-name`、`record-new-btn`。
- 样式：`bg-white border-b border-stone-200 h-14 px-6 flex items-center justify-between`。
- **焦点模式下整段 `<Header />` 不渲染**（不是隐藏，是从 DOM 移除，避免误触）。

### 3.2 页面 A · Library（认知清单）

应用启动 / 编辑 / 取消 / 保存后最终回归的页面。**阅读态**，禁任何文本输入。

#### 整体布局
两栏布局：左 30% / 右 70%（Tailwind: `grid grid-cols-[30%_1fr] h-[calc(100vh-3.5rem)]`）。

#### 左栏：侧栏（自上而下）

```
┌──────────────────────────┐
│ 🔍 [搜索框]              │  ← search
├──────────────────────────┤
│ 活跃认知                  │  ← section label
│ • 认知标题        3 天前  │  ← cognition-item-{id}
│ • 认知标题        昨天   │
│ • ...                     │
├──────────────────────────┤
│ ▼ 被放弃 (3)             │  ← default collapsed
├──────────────────────────┤
│ ▼ 日志列表               │  ← default collapsed
└──────────────────────────┘
```

| 区域 | 组件 | `data-testid` | 备注 |
|------|------|---------------|------|
| 搜索框 | `<SearchInput />` | `cognition-search-input` | 客户端仅搜"活跃"组；debounce 300ms |
| 空搜索结果 | 提示行 | `cognition-search-empty` | 文案 `library.search.empty` |
| 活跃认知段 | `<CognitionList />` | `cognition-list-active` | 默认渲染 |
| 活跃认知项 | `<CognitionListItem />` | `cognition-item-{id}` | 点击 → 右栏切到认知详情 |
| 侧栏无活跃认知 | 空状态 | `library-empty` | 文案 `library.empty` |
| 被放弃折叠头 | `<CollapsibleHeader />` | `cognition-list-abandoned-toggle` | 默认收起；点击展开 |
| 被放弃展开区 | 容器 | `cognition-list-abandoned` | 展开后内部 cognition-item-{id} 共用 |
| 日志列表折叠头 | 同上 | `log-list-toggle` | 默认收起 |
| 日志列表展开区 | `<LogList />` | `log-list` | 展开后按时间编号倒序 |
| 日志项 | `<LogListItem />` | `log-item-{id}` | 点击 → 右栏切到日志详情 |

#### 右栏：详情区

依左侧选中项切换 `CognitionDetail` / `LogDetail` / `EmptyDetail`。

##### `<CognitionDetail />`
| 元素 | `data-testid` |
|------|---------------|
| 详情根容器 | `cognition-detail` |
| 标题 | `cognition-detail-title` |
| 正文 | `cognition-detail-content` |
| 来源段 | `cognition-detail-source` |
| 经验段标题 | `cognition-detail-experiences-title` |
| 经验卡片 | `experience-card-{log_id}` |
| 经验为空 | `experience-empty` |
| 操作区底栏 | `cognition-detail-actions` |
| 按钮：修改 | `cognition-btn-edit` |
| 按钮：放弃 / 恢复 | `cognition-btn-abandon` / `cognition-btn-restore` |
| 按钮：查看关联日志 | `cognition-btn-related-logs` |

行为：
- 内容允许 `user-select: text` 复制；**点击文字禁止任何编辑响应**（通过不挂任何 onClick/onMouseDown in body region）。
- 「修改认知」点击 → `navigate('/workshop?mode=edit_cognition:{id}')`。
- 「放弃 / 恢复」点击 → 弹对应 Modal（仍走 `/library`，不进焦点模式——单步操作无需全屏沉浸）。
- 「查看关联日志」点击 → 侧栏自动展开 `log-list` 并仅显示与本认知绑定的日志。

##### `<LogDetail />`
| 元素 | `data-testid` |
|------|---------------|
| 详情根容器 | `log-detail` |
| 字段：Situation | `log-detail-situation` |
| 字段：Analysis | `log-detail-analysis` |
| 字段：Result | `log-detail-result` |
| 字段：Experience | `log-detail-experience` |
| 按钮：修改 | `log-btn-edit` |
| 按钮：删除 | `log-btn-delete` |
| 按钮：查看对应认知 | `log-btn-cognition` |

行为：
- 「修改日志」点击 → `navigate('/workshop?mode=edit_log:{id}')`。
- 「删除日志」点击 → 弹 `<ConfirmModal kind="delete_log">`。

##### `<EmptyDetail />`
- 当右侧无选中项时显示；纯文字提示「选择左侧一条记录开始阅读」。

### 3.3 页面 B · Workshop（焦点模式 · 焦点全屏）

> **本节是 UI 层最重要的规则。** 进入此页 = 进入"沉浸反思"状态，所有页面 A 元素皆不可见，且无法通过常规 UI 返回——必须经"取消"或"保存"二选一退出。

#### 整体规则
- 路径：`/workshop?mode=new` / `edit_cognition:{id}` / `edit_log:{id}`
- 顶部 `<Header />` **整个不渲染**（不只是隐藏——强制移除，避免误触）。
- 整页只有：焦点徽章 + 编辑器 + (Create 模式的) 左列锚点区 + 取消 / 保存 两个按钮。
- 浏览器返回 / 跨路由离开 → 通过 `useBeforeUnload` + `react-router useBlocker` 拦截，弹原生提示。
- ESC = 取消；`⌘/Ctrl + Enter` = 保存。
- 离开模式最终一定经过 cancel-or-save，不会"留在 workshop 看别的"。

#### entry × 出口行为矩阵

| 场景 | Create `mode=new` | Edit Cognition `edit_cognition:{id}` | Edit Log `edit_log:{id}` |
|------|-------------------|---------------------------------------|--------------------------|
| **Entry** | 点 `[+ 记录]` | 点详情页 `[cognition-btn-edit]` | 点详情页 `[log-btn-edit]` |
| **顶部徽章** | `workshop.mode_badge.new` | `workshop.mode_badge.edit_cognition` | `workshop.mode_badge.edit_log` |
| **左列"锚点区"** | 显示（默认空认知模式） | **隐藏**（仅编辑认知本身） | 显示（已绑定 cognition，不可切换） |
| **右列输入字段** | 4 段 S/A/R/E | 3 段 title / content / source_text | 4 段 S/A/R/E（已绑定） |
| **Save 按钮文案** | `workshop.submit.create` | `workshop.submit.save_cognition` | `workshop.submit.save_log` |
| **Save 成功目标** | `navigate('/library?focus=cognition:{new_id}')` | `navigate('/library?focus=cognition:{id}')`（即修改前的详情页） | `navigate('/library?focus=log:{id}')`（即修改前的详情页） |
| **Save 成功提示** | `toast.success.create` | `toast.success.update_cognition` | `toast.success.update_log` |
| **Cancel 无变更** | 直跳 `/library` | 直跳 `history.back()` 回到详情 | 直跳 `history.back()` 回到详情 |
| **Cancel 有变更** | 弹 `DiscardLogDraft` Modal → 确认 → `/library` | 弹 `DiscardCognitionEdit` Modal → 确认 → `history.back()` | 弹 `DiscardLogEdit` Modal → 确认 → `history.back()` |
| **Cancel 模态"保留"** | 留在编辑态 | 留在编辑态 | 留在编辑态 |
| **浏览器返回/离开拦截** | 启用 | 启用 | 启用 |

> **"有变更"判定（决定是否弹 Discard Modal）**
> - Create 模式：任一字段 trim 后非空 → 有变更
> - Edit 模式：与已加载的 `original` 字段级 diff，任一字段不同 → 有变更
> - 校验失败（缺必填）：Save 按钮 `disabled`；不触发 API；提示 Toast `workshop.toast.required_field`

#### 工作流图

```
                ┌──────────────────┐
                │ 进入焦点模式       │  URL: /workshop?mode={new | edit_* :id}
                └────────┬─────────┘
                         │
                         ▼
             ┌───────────────────────┐
             │ EDITING              │
             │ - Header 隐藏         │
             │ - 编辑器 + 取消/保存  │
             └──────┬─────────┬────┘
                    │         │
                取消/Cmd   保存/Cmd+Enter
                    │         │
                    ▼         ▼
        ┌──────────────────┐ ┌────────────────┐
        │ 是否有变更?       │ │ SAVE (API)     │
        └┬──────────────┬─┘ └──────┬────────┘
       有│              无│         │
         ▼               ▼▼         ▼ 成功
   ┌──────────┐     ┃   直跳     ┃ (URL mode 决定目标)
   │ Discard  │     ┃           ┃
   │ Modal    │     ┃           ┃
   └─┬─────┬──┘     ┃           ┃
  确认│   继续│     ┃           ┃
     ▼   编辑│     ┃           ┃
  history    │     ┃           ┃
  .back()    │     ┃           ┃
             ▼     ▼           ▼
      Create:        Create:        /library?focus=cognition:{new_id}
      Edit Cogn:     Edit Cogn:     /library?focus=cognition:{id}
      Edit Log:      Edit Log:      /library?focus=log:{id}
```

#### data-testid
| 元素 | mode-specific testid |
|------|----------------------|
| 焦点模式根容器 | `workshop-root` |
| Entry 徽章 | `workshop-mode-badge` |
| 锚点区根容器（Create/Edit Log 模式） | `workshop-anchor-zone` |
| 选择认知按钮（Create 模式空状态） | `anchor-select-btn` |
| 锚点已选状态 | `anchor-selected-{id}` |
| "当前为空认知模式"提示（Create 模式） | `anchor-empty-mode` |
| Edit Cognition 模式的 title | `cognition-edit-title` |
| Edit Cognition 模式的 content | `cognition-edit-content` |
| Edit Cognition 模式的 source_text | `cognition-edit-source-text` |
| 输入区根容器 | `log-editor` |
| Situation / Analysis / Result / Experience | `log-field-situation` / `log-field-analysis` / `log-field-result` / `log-field-experience` |
| Save 按钮 | `log-submit` |
| Cancel 按钮 | `log-cancel` |

### 3.4 通用 Modal：`<ConfirmModal />`

| 元素 | `data-testid` |
|------|---------------|
| 弹窗根 | `confirm-modal` |
| 标题 | `confirm-modal-title` |
| 原因输入框（abandon / restore 用） | `confirm-modal-reason` |
| 确认按钮 | `confirm-modal-confirm` |
| 取消按钮 | `confirm-modal-cancel` |

- 二次确认文案按 `kind` 切换：`abandon` / `restore` / `delete_log` / `discard_log_draft` / `discard_cognition_edit` / `discard_log_edit`。
- 危险（abandon / restore / delete）的"确认按钮"用 `bg-red-700`；放弃草稿 / Discard Log Edit 用 `bg-stone-800`（非破坏性）。
- 跨字段覆盖：列表项 / 详情页操作按钮 / 焦点模式 Cancel 全部复用此组件。

---

## 4. 交互与状态感知 (State Feedback)

### 4.1 Loading
- 异步请求期间必须展示：
  - **列表场景**：骨架屏 `<div className="animate-pulse h-4 bg-stone-200 rounded" />` × 3 行。
  - **按钮场景**：按钮置灰 + 内部 `Loader2` 图标 `animate-spin`，禁用重复点击。
- 严禁"按钮按下后什么都没发生"。

### 4.2 Hover
- 按钮必须有 `hover:bg-{color}-xxx` 显式定义，配合 `transition-colors`。
- 列表项悬停：`hover:bg-stone-100`、`cursor-pointer`、`transition-colors`。

### 4.3 空状态 (Empty State)
| 场景 | 文案 key | 视觉 |
|------|---------|------|
| 无活跃认知 | `library.empty` | 居中 + `BookOpen` 图标 |
| 无日志 | `library.empty_logs` | 居中 + `FileText` 图标（仅 log-list 展开且为空时显示） |
| 无经验 | `experience.empty` | 灰色 13px 文字一行 |
| 无搜索结果 | `library.search.empty` | "未找到匹配『{kw}』的认知" |

### 4.4 Toast
- 通过简单 `useToast()` hook（自实现；不引入 sonner / react-hot-toast）。
- 类型：`success` / `error` / `info`；3 秒自动消失；最多同屏 1 条（多触发时排队）。
- 文案 key 见 §1.2。

### 4.5 错误兜底
- 网络/接口异常：Toast `toast.error.network`。
- 校验失败：表单下方红色文字 + Toast。
- 状态机冲突（重复 abandon/restore）：Toast 业务专属 key（`toast.error.validation`）。

### 4.6 阅读态补充规则（与 Page A 强隔离相关）
- Page A 的任何位置**禁止**出现 `<input>` / `<textarea>` / `<select>` / `<contenteditable>`。
- 阅读态下唯一允许改动数据的行为：
  - 顶部 `[+ 记录]` → 进入焦点模式
  - 详情页 `cognition-btn-edit` / `log-btn-edit` → 进入焦点模式
  - 详情页 `cognition-btn-abandon` / `cognition-btn-restore` / `log-btn-delete` → 弹 Modal（短流，不进焦点模式）
  - `cognition-btn-related-logs` → 只切侧栏展开/筛选
- Toast 只允许在 Save / Cancel 操作结果中各出现一次，不允许重复触发。

---

## 5. 组件编写信条 (Component Rules)

### 5.1 样式
- **仅用 Tailwind 工具类**；**禁止**手写 `.css`、CSS Modules、styled-components。
- 一行超过 8 个工具类，提取为 `cn(...)` 调用或抽子组件，避免 JSX 内联臃肿。

### 5.2 职责单一
- 复杂组件必须拆 `View`（纯渲染）+ `Hook`（数据/状态）。
  - 例：`CognitionDetail` ← `useCognitionDetail(id)` + `<CognitionDetailView cognition={...} actions={...} />`。
- 业务校验函数集中在 `frontend/src/utils/validate.ts`；不允许散落到组件内联。

### 5.3 DOM 契约
- 每写一个新交互元素 → **先给 `data-testid`** 再写业务；这是顺序约束，不是事后补。
- Playwright 测试中严禁 `page.locator('text=提交')` 这类选择器；一律 `data-testid`。

### 5.4 受控输入（页面 B 编辑器）
```tsx
// ✅ 受控 + 自适应高度
<textarea
  data-testid="log-field-situation"
  rows={Math.max(3, value.split('\n').length)}
  value={value}
  onChange={(e) => onChange(e.target.value)}
  className="w-full resize-none rounded border border-stone-200 bg-white p-3 focus:border-stone-800 focus:outline-none"
  placeholder={t('workshop.placeholder.situation')}
/>
```

### 5.5 列表渲染
- 长列表必须挂 `:key`（用后端稳定 ID，不用 index）。
- 列表容器必须有 `data-testid="*-list"`，每项 `data-testid="*-item-{id}"`。

### 5.6 阅读态约束复述（与 §0 一致）
- `pages/Library.tsx` 内**不允许**任何受控输入组件。
- 若未来需要筛选条件/排序 chip，落到 `data-testid` 化的 `<button>`（非 input）。

---

## 6. 表单校验规则 (Form Validation Rules)

> 所有校验函数集中在 `frontend/src/utils/validate.ts`；按用途 export 独立函数。

| 场景 | 校验规则 | 失败提示 |
|------|---------|---------|
| 新建 / 修改日志（S/A/R） | 不可空 + trim 后非空 | `workshop.toast.required_field` |
| 空认知模式的 Experience | 不可空 | `workshop.toast.new_cognition_requires_experience` |
| 放弃 / 恢复认知的 reason | 不可空 + 长度 ≥ 4 | `modal.{abandon,restore}.reason_required` |
| 新建 / 编辑认知的 title | 不可空 + ≤ 120 字符 | `workshop.toast.required_field` |
| 编辑认知的 source_text | 不可空 | `workshop.toast.required_field` |
| 搜索关键词 | 不可空（前端禁用空请求） | `library.search.empty` 兜底 |

---

## 7. 反例 (Anti-patterns)

> 写给 AI：以下情况在评审中视为缺陷，**直接驳回**。

1. **任何可见中英文硬编码**：`<button>提交</button>` 立刻驳回。
2. **依赖文案/CSS 的选择器**：测试里 `page.locator('text=放弃')` 立刻驳回。
3. **手写 CSS 文件**：除 `index.css`（Tailwind 入口）外的 `.css` 文件立刻驳回。
4. **页面 A 出现任何输入组件**：违反"阅读/创作态硬隔离"，立刻驳回。
5. **页面 B 焦点模式出现多余菜单**：除 mode 徽章、编辑器、Cancel、Submit 外暴露其他 UI，立刻驳回。
6. **顶部 NavBar 出现两个入口**：只剩应用名 + `[+ 记录]`，出现更多入口立刻驳回。
7. **空认知模式下漏校验 Experience**：导致后端 race condition，立刻驳回。
8. **fancy 装饰**：emoji/CSS 动画背景/玻璃拟态（PRD §4 已锁）；出现一次即驳回。
9. **图标库非 lucide-react**：例如使用 react-icons / heroicons；立刻驳回。
10. **主色板漂移**：擅自使用 `bg-blue-500`/`bg-indigo-600` 替代 Warm Cream 体系；立刻驳回（除非显式切换到备选方案 A）。
11. **侧栏出现第三个折叠组**：「活跃 → 列表」「被放弃」「日志列表」已固定为侧栏全部内容，添加新折叠组必须经用户拍板。
12. **详情页允许内联编辑**：违反 §0 阅读/创作态硬隔离，立刻驳回。

---

## 8. 字体与富文本 (Typography & Rich Content)

> 本节是 PRD §4 "插入手绘内容或图表" 红线的落地形态。

- **MVP 仅纯文本**：4 段编辑器只接受纯文本；不接受 Markdown 渲染、不接受 HTML、不接受图片。
- **P2+ 方向（不实现）**：可基于 Markdown 语法支持图片插入、流程图 / 思维导图。本期不实现；任何 P2 引入必须先在 `3_UI_RULES.md` 增补章节。
- **textarea 自适应**：行数 = `Math.max(3, content.split('\n').length)`，不限制最大长度。
- **等宽字体**：编辑器选 `font-mono`（用户写日志偏好，便于断句）；详情展示选默认 `font-sans`。
- **空行保留**：保存和展示时空行 `"\n\n"` 必须 1:1 还原（不做段落合并）。
- **复制**：详情页允许 `user-select: text`；不挂任何 click handler 到正文。

---

## 9. 视觉验收样例 (Visual Acceptance)

> 一个能跑通、视觉达标的最低要求：

- [ ] 应用启动后，顶部只有 `Reflections` 与 `[+ 记录]` 两个元素，**无其他导航**。
- [ ] 侧栏默认显示：搜索框 + 活跃认知列表；底部两个折叠组「被放弃」与「日志列表」均收起。
- [ ] 没有活跃认知时侧栏显示 `library-empty` 空态，右栏 `<EmptyDetail />` 提示选中。
- [ ] 点击 `[+ 记录]` → **整页被替换**为 `<Workshop mode=new />`，Library 整段不渲染（不是叠加 Modal）。
- [ ] Create 模式下 Save 成功后跳转 `/library?focus=cognition:{new_id}`，该认知短暂高亮（`animate-pulse` 一次）。
- [ ] Edit Cognition 模式下 Save 成功后**必须回到那条认知的详情页**（不是 /library 根），Cancel（无变更）`history.back()` 同理。
- [ ] Edit Log 模式 Save 成功后跳到该日志详情；Cancel 同上 `history.back()`。
- [ ] Cancel 有变更 → 弹对应 Modal（Create / Edit Cogn / Edit Log 三种不同文案），确认后回到原页；取消 Modal 留在编辑态。
- [ ] 页面 B 焦点模式下：①顶部 Header 不渲染 ②左列（Create/Edit Log）显示锚点区或已绑定 cognition，③右列编辑器 4 段/3 段 ④底部 Cancel + Submit；除此之外没有任何 UI。
- [ ] Delete / Abandon / Restore 走 `<ConfirmModal />`：reason 输入非空才能 Confirm；Confirm 按钮按 kind 上色（危险 vs 普通）。
- [ ] 搜索输入实时筛选活跃认知；空结果文案明确；清空输入恢复完整。
- [ ] 切换 zh-CN 语言：所有按钮/标题/Toast 文案切换；4 段字段内容（用户原创）**不变**。
- [ ] 键盘 ESC = 取消；`⌘/Ctrl + Enter` = 保存；Tab 在 4 个输入 + Cancel + Submit 间循环。

---

## 10. 后续 Phase 才会出现、但本节先显式留口的扩展点

| 扩展点 | 触发条件 | 备注 |
|--------|---------|------|
| 暗色模式 | 用户明确要求 | 切回 §2.1 表格同套 Tailwind 类前缀，加 `dark:` 即可；MVP 不启用 |
| 富文本 / Markdown | PRD 解除 Out-of-Scope | 需重写 `<LogEditor />`，暂不预设结构 |
| 服务端渲染（SSR） | 引入 Next.js | 同步重写 `<App />` 入口，编辑/创作态硬隔离逻辑不变 |
| 主色板切换至方案 A（Notion 经典） | Warm Cream 实际效果不达预期 | 仅替换 §2.1 颜色表，组件 class 名结构不变 |
