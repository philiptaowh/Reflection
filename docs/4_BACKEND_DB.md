# 4_BACKEND_DB.md: 数据与后端规范 (Personal Reflection System)

> 配套文档：`docs/1_PRD.md`（产品需求）、`docs/原型.md`（原型架构）、`docs/2_ARCHITECTURE.md`（架构）、`docs/3_UI_RULES.md`（UI 规范）、`docs/SKILL.md`（工程红线）。

---

## 0. 环境与依赖基线 (Environment & Dependencies)

> 本节固化后端运行环境；其他文件不再重复。

| 项目 | 值 |
|------|---|
| Python 解释器 | `C:/ProgramData/anaconda3/python.exe`（conda base，Python 3.12.7） |
| ORM | SQLAlchemy 2.0.x（已预装） |
| 迁移 | Alembic 1.13.x（已预装） |
| 校验 | Pydantic 2.8.x（已预装） |
| 日志 | stdlib `logging` + `RotatingFileHandler`（**不用 loguru**） |
| HTTP 测试 | FastAPI `TestClient`（基于 httpx，已预装） |
| 一次性安装 | `C:/ProgramData/anaconda3/python.exe -m pip install fastapi 'uvicorn[standard]' ruff` |

包约束：`backend/requirements.txt` 内锁定如下版本（不漂移）：

```
fastapi==0.115.*
uvicorn[standard]==0.32.*
sqlalchemy==2.0.34
alembic==1.13.3
pydantic==2.8.2
pydantic-settings==2.6.*
httpx==0.27.*
pytest==8.*
ruff==0.7.*
```

---

## 1. 认证与授权 (Authentication)

> 🛡️ **本项目是单用户本机版**，本节的核心是**显式说明不实现**什么，并留好**未来平滑迁移位**。

### 1.1 当前实现：NONE
- ❌ 不引入 JWT、Session、OAuth、API Key、登录页、注册页、Auth Middleware。
- ❌ 不实现 RBAC 与权限分级。
- ❌ FastAPI 不挂任何 `Depends(get_current_user)`。

### 1.2 常量替代：LOCAL_USER_ID
```python
# backend/app/config.py
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="REFLECTIONS_")
    
    DB_PATH: str = "data/reflections.db"
    LOG_LEVEL: str = "INFO"
    LOCAL_USER_ID: str = "local"   # ✅ 单用户版唯一身份

settings = Settings()
```

**整个后端代码库对 `user_id` 的所有引用都必须经过 `settings.LOCAL_USER_ID`**——绝不允许文件中出现裸字符串 `"local"`：

```python
# ✅ 正确
from app.config import settings
.where(CognitionORM.user_id == settings.LOCAL_USER_ID)

# ❌ 违规（裸字符串）
.where(CognitionORM.user_id == "local")
```

### 1.3 未来迁移路径
| 触发条件 | 动作 |
|---------|------|
| 用户明确要求多用户 | 引入 `app/auth/` 目录，添加 `get_current_user` 依赖；`settings.LOCAL_USER_ID` 替换为 `Depends(get_current_user)` 返回的用户 ID；Repository 层签名改 `def list_active(self, user_id: str)` |
| 部署到非本机 | 切换 `DATABASE_URL` 由 SQLite → MySQL（Alembic 已抽象，无需改 schema） |

---

## 2. 数据库结构与迁移 (DB & Migrations)

### 2.1 文件位置
| 类型 | 路径 | `.gitignore` |
|------|------|-----------|
| SQLite 数据文件 | `backend/data/reflections.db` | ✅ 全部排除 `backend/data/` |
| 测试 DB | `backend/data/test_reflections.db`（运行时生成） | ✅ |

数据库 URL 在 `db.py` 中组装：

```python
# backend/app/db.py
from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base, Session

from app.config import settings

DB_DIR = Path(__file__).resolve().parent.parent / "data"
DB_DIR.mkdir(parents=True, exist_ok=True)

DB_FILE = DB_DIR / settings.DB_PATH  # 默认 'reflections.db'

engine = create_engine(
    f"sqlite:///{DB_FILE}",
    connect_args={"check_same_thread": False},
    echo=False,
)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base = declarative_base()


def get_session() -> Session:
    """FastAPI Depends: 每次请求一个 session，请求结束关闭。"""
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()
```

### 2.2 Alembic 迁移规范（强红线）
- 🚫 **禁止** 任何形式的手工 DDL：`CREATE TABLE` / `ALTER TABLE` / `DROP TABLE` 必须通过 Alembic 迁移脚本。
- 迁移脚本必须**单向前进**，禁止 `alembic stamp` 跳过。
- 命名约定：`alembic/versions/{6 位序号}_{snake_case 描述}.py`，例：`0001_init_cognitions_reflection_logs.py`。
- 每次 schema 变更 = 1 个迁移脚本；PR 评审里"无迁移但 ORM 改了字段"立刻驳回。
- 初次初始化顺序：
  1. `alembic init alembic`
  2. 调整 `alembic/env.py` 的 `target_metadata = Base.metadata`
  3. 首次生成：`alembic revision --autogenerate -m "init cognitions and reflection_logs"`
  4. 应用：`alembic upgrade head`
- 开发期反复迭代命令：
  ```bash
  PY=C:/ProgramData/anaconda3/python.exe
  $PY -m alembic revision --autogenerate -m "<msg>"
  $PY -m alembic upgrade head
  $PY -m alembic downgrade -1   # 回滚
  ```

### 2.3 PRAGMA 设置（SQLite 强制）
在 `db.py` 的 `engine` 上注册事件，确保每条连接开启外键：

```python
from sqlalchemy import event

@event.listens_for(engine, "connect")
def _fk_pragma_on_connect(dbapi_connection, _):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()
```
> 不开此 pragma，SQLite 默认不强制 FK，CASCADE/RESTRICT 行为会失效。

---

## 3. 租户安全与隔离 (Data Security & RLS)

> 配合 §1 的 `LOCAL_USER_ID`，本节给出 Repository 层强制契约。

### 3.1 Repository 强制注入 user_id 过滤

```python
# backend/app/repositories/cognition_repo.py
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.models.cognition import CognitionORM


class CognitionRepository:
    """🚫 严禁任何方法 query 时省略 user_id 过滤。"""
    
    def __init__(self, session: Session):
        self.session = session
    
    def list_active(self) -> list[CognitionORM]:
        return self.session.execute(
            select(CognitionORM)
            .where(
                CognitionORM.user_id == settings.LOCAL_USER_ID,
                CognitionORM.status == "active",
            )
            .order_by(CognitionORM.updated_at.desc())
        ).scalars().all()
    
    def get(self, cognition_id: str) -> CognitionORM | None:
        return self.session.execute(
            select(CognitionORM)
            .where(
                CognitionORM.user_id == settings.LOCAL_USER_ID,
                CognitionORM.id == cognition_id,
            )
        ).scalar_one_or_none()
    
    # ... 全部方法同上：user_id 第一道 WHERE
```

### 3.2 评审检查清单（PR 模板必填）
每次涉及 Repository / 服务的提交，必须勾选以下项：
- [ ] 每个新方法在 `SELECT` 中存在 `WHERE user_id == settings.LOCAL_USER_ID`
- [ ] 不存在使用 `session.execute(select(...).where(...))` 而不带 user_id 的"裸查"语句
- [ ] 不存在任何 `from app.models import *` 之后直接构造裸 SQL 的代码

> 编写/修改 Repository 后必须 `grep -E "user_id" backend/app/repositories/*.py` 自检。

### 3.3 敏感字段保护
- 密码 / Token：本项目 MVP 不存任何敏感字段。
- 状态机字段：`abandoned_reason` / `restored_reason` 不脱敏（个人反思工具，理由本就是给自己看的）。
- 数据库连接字符串、API Key：写日志前一律 `<REDACTED>`（架构 R-5）。

---

## 4. 📝 日志规范 (Logging Standards)

每个请求必须具有请求 ID（响应头 `X-Request-ID`），并进入该请求产生的所有日志。422、领域错误和未处理异常均记录方法、路径和请求 ID；禁止记录认知正文、日志正文、请求体、凭证或连接串。前端只可上报定长的错误类型、消息、堆栈、页面路径和关联请求 ID。

> 选型：**stdlib `logging`**（不用 loguru）。

### 4.1 配置文件
```python
# backend/app/utils/logging_config.py
import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path

from app.config import settings

LOG_DIR = Path(__file__).resolve().parents[2] / "logs"
LOG_DIR.mkdir(parents=True, exist_ok=True)
LOG_FILE = LOG_DIR / "app.log"


def setup_logging() -> None:
    fmt = "%(asctime)s - %(name)s - %(levelname)s - %(message)s"
    formatter = logging.Formatter(fmt)
    
    file_handler = RotatingFileHandler(
        LOG_FILE,
        maxBytes=10 * 1024 * 1024,   # 10 MB
        backupCount=5,
        encoding="utf-8",
    )
    file_handler.setFormatter(formatter)
    
    stream_handler = logging.StreamHandler()
    stream_handler.setFormatter(formatter)
    
    root = logging.getLogger()
    root.setLevel(getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO))
    # 防止重复初始化（uvicorn --reload 下常见）
    if not any(isinstance(h, RotatingFileHandler) for h in root.handlers):
        root.addHandler(file_handler)
    if not any(isinstance(h, logging.StreamHandler) and getattr(h, "_ref_stream", False) for h in root.handlers):
        stream_handler._ref_stream = True
        root.addHandler(stream_handler)


def get_logger(name: str) -> logging.Logger:
    return logging.getLogger(name)
```

### 4.2 启动顺序（`app/main.py`）
```python
from app.utils.logging_config import setup_logging, get_logger

setup_logging()
log = get_logger(__name__)
app = FastAPI(title="Reflections API", ...)
# ...
log.info("Reflections API started, db=%s", settings.DB_PATH)
```

### 4.3 日志格式固定
```
2026-07-13 14:23:11,034 - app.services.cognition_service - INFO - cognition.list returned 12 items
```
> 时间 (24h) - 模块名 - 级别 - 消息；模块名取 logger 名（dot-separated 调用栈路径）。

### 4.4 级别约定
| 级别 | 用途 |
|------|------|
| `INFO` | 启动 / 关闭、状态机迁移、API 关键事件（创建/删除/恢复） |
| `ERROR` | 异常、API 4xx/5xx 响应、Repository / Service 抛错 |
| `DEBUG` | 仅本地开发；不写生产 |

> `ERROR` 日志必须包含完整 traceback（通过 `exc_info=True` 或全局 exception handler 自动捕获）。

### 4.5 全局异常处理（`app/main.py`）
```python
import logging
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.exceptions import DomainError

log = logging.getLogger(__name__)

@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    log.exception("Unhandled exception at %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"code": 50000, "message": "Internal server error"},
    )

@app.exception_handler(DomainError)
async def domain_error_handler(request: Request, exc: DomainError):
    log.warning("Domain error at %s %s: %s (code=%s)", request.method, request.url.path, exc, exc.code)
    return JSONResponse(
        status_code=exc.http_status,
        content={"code": exc.code, "message": str(exc)},
    )
```

### 4.6 `.gitignore`
```
backend/logs/*.log
backend/logs/*.log.*
backend/data/
```

---

## 5. 自定义异常与状态机错误 (Exceptions)

```python
# backend/app/exceptions.py
class DomainError(Exception):
    """领域错误基类。所有抛给上层的业务异常必须继承此。"""
    code: int = 50000
    http_status: int = 400


class ValidationError(DomainError):
    code = 42200
    http_status = 422


class ReasonRequiredError(ValidationError):
    """放弃 / 恢复时的 reason 必填校验。"""
    code = 42201


class EmptyModeExperienceRequiredError(ValidationError):
    """空认知模式下 Experience 必填。"""
    code = 42202


class RequiredFieldError(ValidationError):
    """S/A/R 等必填字段缺失。"""
    code = 42203


class StateConflictError(DomainError):
    """状态机冲突：重复 abandon / restore 等。"""
    code = 40900
    http_status = 409


class NotFoundError(DomainError):
    code = 90000
    http_status = 404
```

对应 4_BACKEND_DB §0 响应码约定（与 2_ARCHITECTURE §6 一致）：
- `42xxx`：校验失败
- `409xx`：状态机冲突
- `900xx`：资源不存在

---

## 6. 测试数据与环境隔离 (Testing & Seeding)

### 6.1 环境变量
| 变量 | 用途 |
|------|------|
| `REFLECTIONS_APP_ENV=test` | 测试模式；切换到 `test_reflections.db`、开放 teardown 端点、关闭日志写文件 |
| `REFLECTIONS_LOG_LEVEL=DEBUG` | 可选；测试时也可保留 INFO |

`config.py` 中读取：
```python
APP_ENV: str = "dev"   # dev | test
```

并在 `db.py` 中按 env 选择文件名：
```python
DB_FILENAME = "test_reflections.db" if settings.APP_ENV == "test" else settings.DB_PATH
```

### 6.2 测试文件结构
```
backend/
├── tests/
│   ├── conftest.py             # fixture: db_engine / session / client / seed
│   ├── unit/
│   │   ├── test_cognition_repo.py
│   │   ├── test_log_repo.py
│   │   └── test_state_machine.py
│   └── e2e/
│       ├── test_cognitions_api.py
│       └── test_logs_api.py
```

### 6.3 Conftest 关键约定
```python
# backend/tests/conftest.py（节选）
import os
os.environ["REFLECTIONS_APP_ENV"] = "test"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from app.main import app
from app.db import engine, Base
from app.config import settings


@pytest.fixture(scope="function")
def engine():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield engine
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def session(engine):
    SessionLocal = sessionmaker(bind=engine)
    s = SessionLocal()
    try:
        yield s
    finally:
        s.close()


@pytest.fixture
def client(session):
    def _override_get_session():
        try:
            yield session
        finally:
            pass
    app.dependency_overrides[get_session] = _override_get_session
    with TestClient(app) as c:
        yield c
```

### 6.4 数据初始化

仓库不提供生成预设业务记录的种子脚本。开发数据库首次启动时保持空白；测试记录仅由隔离的 pytest / Playwright 测试夹具临时创建并清理。

### 6.5 Teardown 接口（仅测试环境开启）
```python
# app/api/dev.py
from fastapi import APIRouter, HTTPException
from app.db import Base, engine
from app.config import settings

router = APIRouter()

@router.post("/api/v1/dev/reset-db")
def reset_db():
    if settings.APP_ENV != "test":
        raise HTTPException(403, "Only available in test env")
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    return {"code": 0, "data": {"ok": True}}
```

> 此端点由 `app/main.py` 在 `settings.APP_ENV == "test"` 时挂载；生产永远不可达。

### 6.6 验证命令
```bash
PY=C:/ProgramData/anaconda3/python.exe
$PY -m ruff check .
$PY -m pytest -q
# 端到端手动：先启后端 + 前端，浏览器跑通 F-13
```

---

## 7. 核心实体表 (Database Schema)

> 本节定义 SQLAlchemy ORM 与 DDL。Alembic 迁移脚本必须严格按此节生成。

### 7.1 表：`cognitions` （认知）

| 列 | SQLAlchemy 类型 | 约束 | 说明 |
|----|----------------|------|------|
| `id` | `String(36)` | PK | UUID v4 |
| `title` | `String(120)` | NOT NULL | 列表 / 详情主显示文本 |
| `content` | `Text` | NOT NULL | 详情正文 |
| `source_text` | `Text` | NOT NULL | 创建来源 / 日志 S+A+R 快照 |
| `status` | `String(16)` | NOT NULL, CHECK IN `('active','abandoned')`, DEFAULT `'active'` | 状态机 |
| `abandoned_reason` | `Text` | NULL | 放弃原因（仅 abandoned 时非空） |
| `restored_reason` | `Text` | NULL | 恢复原因（最近一次恢复时填写） |
| `user_id` | `String(64)` | NOT NULL, DEFAULT `LOCAL_USER_ID` | 单用户版固定 |
| `created_at` | `DateTime` | NOT NULL, DEFAULT `utcnow` | UTC |
| `updated_at` | `DateTime` | NOT NULL, DEFAULT `utcnow`, onupdate=`utcnow` | UTC |
| `abandoned_at` | `DateTime` | NULL | 审计 |
| `restored_at` | `DateTime` | NULL | 审计 |

**索引**：
- `idx_cognitions_user_status` ON `(user_id, status)` ← 最常用查询（活跃 / 被放弃列表）
- `idx_cognitions_user_updated` ON `(user_id, updated_at DESC)` ← 排序用
- `idx_cognitions_user_title` ON `(user_id, title)` ← F-12 搜索 LIKE 配合（SQLite 下 LIKE '%x%' 仍会全表扫，但索引降级为 on-disk sort）

**SQLAlchemy 声明（节选）**：
```python
# backend/app/models/cognition.py
import uuid
from datetime import datetime, timezone
from sqlalchemy import CheckConstraint, Index, String, Text, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base
from app.config import settings


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class CognitionORM(Base):
    __tablename__ = "cognitions"
    __table_args__ = (
        CheckConstraint("status IN ('active','abandoned')", name="ck_cognitions_status"),
        Index("idx_cognitions_user_status", "user_id", "status"),
        Index("idx_cognitions_user_updated", "user_id", "updated_at"),
    )
    
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    source_text: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="active")
    abandoned_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    restored_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    user_id: Mapped[str] = mapped_column(String(64), nullable=False, default=settings.LOCAL_USER_ID)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow)
    abandoned_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    restored_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    
    # 关联
    logs: Mapped[list["ReflectionLogORM"]] = relationship(
        "ReflectionLogORM",
        back_populates="cognition",
        cascade="save-update, merge",  # ❌ 不允许 delete-cascade（用 RESTRICT 保护）
        lazy="selectin",
    )
```

### 7.2 表：`reflection_logs` （反思日志）

| 列 | SQLAlchemy 类型 | 约束 | 说明 |
|----|----------------|------|------|
| `id` | `String(36)` | PK | UUID v4 |
| `cognition_id` | `String(36)` | NOT NULL, FK → `cognitions.id` ON DELETE `RESTRICT` | 关联认知 |
| `situation` | `Text` | NOT NULL | S |
| `analysis` | `Text` | NOT NULL | A |
| `result` | `Text` | NOT NULL | R |
| `experience` | `Text` | NULL | E（绑认知选填；空认知模式必填但提交后写为空字符串） |
| `user_id` | `String(64)` | NOT NULL, DEFAULT `LOCAL_USER_ID` | |
| `created_at` | `DateTime` | NOT NULL, DEFAULT `utcnow` | UTC |
| `updated_at` | `DateTime` | NOT NULL, DEFAULT `utcnow`, onupdate=`utcnow` | UTC |

**索引**：
- `idx_logs_user_cognition_created` ON `(user_id, cognition_id, created_at DESC)` ← F-06 关联日志列表
- `idx_logs_user_cognition` ON `(user_id, cognition_id)` ← F-12 搜索反查

**SQLAlchemy 声明（节选）**：
```python
# backend/app/models/log.py
class ReflectionLogORM(Base):
    __tablename__ = "reflection_logs"
    __table_args__ = (
        Index("idx_logs_user_cognition_created", "user_id", "cognition_id", "created_at"),
        Index("idx_logs_user_cognition", "user_id", "cognition_id"),
    )
    
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    cognition_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("cognitions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    situation: Mapped[str] = mapped_column(Text, nullable=False)
    analysis: Mapped[str] = mapped_column(Text, nullable=False)
    result: Mapped[str] = mapped_column(Text, nullable=False)
    experience: Mapped[str | None] = mapped_column(Text, nullable=True)
    user_id: Mapped[str] = mapped_column(String(64), nullable=False, default=settings.LOCAL_USER_ID)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow)
    
    cognition: Mapped["CognitionORM"] = relationship("CognitionORM", back_populates="logs")
```

### 7.3 关系图

```
cognitions (1) ────────< reflection_logs (N)
    id                      cognition_id (FK, ON DELETE RESTRICT)
    user_id                 user_id
    status                  S / A / R / E
    abandoned_reason /      experience (NULL → 不显示经验卡片)
    restored_reason /       
    abandoned_at /          
    restored_at             
```

### 7.4 状态机迁移辅助存储（"恢复时合成经验"的实现）

恢复一条 cognition 时（§5 状态机 `restore`）：
1. 更新 `cognitions`：`status='active'`、`restored_reason=...`、`restored_at=now()`。
2. **新建**一条 `reflection_logs` 记录作为"审计卡"：
   - `situation = '(recovery audit)'`
   - `analysis = ''`
   - `result = ''`
   - `experience = f"[放弃原因] {abandoned_reason}\n[恢复原因] {restored_reason}"`（来自 PRD §5.3 锁定格式）
3. 同一事务内；任一失败回滚。

> 此实现细节已在 2_ARCHITECTURE §4.3 中给出；本节确认其落表形态。

---

## 8. Pydantic Schema 草图

> 仅展示关键 Request/Response 形态，详细在 5_AGENT_RULES 编码时落实。

```python
# backend/app/schemas/cognition.py
from pydantic import BaseModel, Field
from datetime import datetime

class CognitionCreate(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    content: str = Field(min_length=1)
    source_text: str = Field(min_length=1)

class CognitionUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=120)
    content: str | None = None
    source_text: str | None = None

class CognitionResponse(BaseModel):
    id: str
    title: str
    content: str
    source_text: str
    status: str
    abandoned_reason: str | None
    restored_reason: str | None
    created_at: datetime
    updated_at: datetime
    
    model_config = {"from_attributes": True}


class AbandonRequest(BaseModel):
    reason: str = Field(min_length=4)


class RestoreRequest(BaseModel):
    reason: str = Field(min_length=4)
```

```python
# backend/app/schemas/log.py
class LogCreateWithCognition(BaseModel):
    """绑定现有认知模式"""
    cognition_id: str
    situation: str = Field(min_length=1)
    analysis: str = Field(min_length=1)
    result: str = Field(min_length=1)
    experience: str | None = None

class LogCreateNewCognition(BaseModel):
    """空认知模式"""
    situation: str = Field(min_length=1)
    analysis: str = Field(min_length=1)
    result: str = Field(min_length=1)
    experience: str = Field(min_length=1)   # ✅ 必填

class LogResponse(BaseModel):
    id: str
    cognition_id: str
    situation: str
    analysis: str
    result: str
    experience: str | None
    created_at: datetime
    updated_at: datetime
    
    model_config = {"from_attributes": True}
```

---

## 9. 搜索实现规约 (F-12 Search Contract)

```python
# backend/app/utils/search.py
from sqlalchemy import select, or_
from sqlalchemy.orm import Session

from app.config import settings
from app.models.cognition import CognitionORM
from app.models.log import ReflectionLogORM


def search_cognitions(session: Session, keyword: str) -> list[CognitionORM]:
    """MVP: LIKE '%kw%' 命中 cognition.title OR 任一绑定 log 的 S/A/R/E。
    返回仅 active 状态的认知；按 updated_at DESC。
    """
    kw = keyword.strip()
    if not kw:
        return []
    
    pattern = f"%{kw}%"
    
    # 1) 直接命中 title
    by_title = session.execute(
        select(CognitionORM.id).where(
            CognitionORM.user_id == settings.LOCAL_USER_ID,
            CognitionORM.status == "active",
            CognitionORM.title.like(pattern),
        )
    ).scalars().all()
    
    # 2) 反查：从日志字段命中 → 取出 cognition_id
    by_log = session.execute(
        select(ReflectionLogORM.cognition_id).where(
            ReflectionLogORM.user_id == settings.LOCAL_USER_ID,
            or_(
                ReflectionLogORM.situation.like(pattern),
                ReflectionLogORM.analysis.like(pattern),
                ReflectionLogORM.result.like(pattern),
                ReflectionLogORM.experience.like(pattern),
            )
        ).distinct()
    ).scalars().all()
    
    # 3) 合并去重，最终再过滤 active + user_id
    ids = set(by_title) | set(by_log)
    if not ids:
        return []
    
    rows = session.execute(
        select(CognitionORM)
        .where(
            CognitionORM.id.in_(ids),
            CognitionORM.user_id == settings.LOCAL_USER_ID,
            CognitionORM.status == "active",
        )
        .order_by(CognitionORM.updated_at.desc())
    ).scalars().all()
    return list(rows)
```

搜索端点落到 `app/api/search.py`，转发给本函数。

---

## 10. 反模式 (Anti-patterns)

> 写给 AI：以下情况在评审中视为缺陷，**直接驳回**。

1. **裸字符串 `"local"` 出现在任何 .py 文件**：必须经过 `settings.LOCAL_USER_ID`。
2. **手工 DDL**：任何形式的 `CREATE TABLE` 直接写 SQL 必须驳回，全部走 Alembic。
3. **`PRAGMA foreign_keys`** 没开：连不上 cascade/restrict 默认行为，FK 形同虚设。
4. **Repository 层查询缺 `user_id` 过滤**：即技术能跑通也视为违反 §3。
5. **`loguru` 等第三方日志库**：违反 2_ARCHITECTURE §1 选型。
6. **测试用生产 DB 路径**：`tests/` 下任何代码访问 `data/reflections.db` 而不是 `data/test_reflections.db` 即驳回。
7. **`datetime.now()` 不带 timezone**：所有 DB 时间列必须 `datetime.now(timezone.utc)`。
8. **跨层反向依赖**：`repositories/` 引用 `services/`，或 `models/` 引用 `schemas/`，立刻驳回。
9. **Alembic 迁移脚本只 `--autogenerate` 不读 diff**：每个生成的迁移文件必须人工审查 `upgrade()` / `downgrade()` 内容是否合理。
10. **恢复 cognition 时没生成审计 log**：违反 §7.4 状态机迁移契约。

---

## 11. 后续 Phase 才会出现、但本节先显式留口的扩展点

| 扩展点 | 触发条件 | 备注 |
|--------|---------|------|
| 多用户 | 用户明确要求 | `settings.LOCAL_USER_ID` → `Depends(get_current_user)`；Repository 签名 `def list_active(self, user_id: str)` |
| MySQL / PostgreSQL | 部署到非本机 | Alembic 已抽象；只需替换 `engine` 配置 |
| 全文搜索 / FTS5 | 认知量过百 | 加 `cognitions_fts` 虚拟表 + 触发器；保留 §9 LIKE 实现作为 fallback |
| 软删除 cognition | PRD 解除"无删除认知" | 加 `cognitions.deleted_at`；用 `RESTRICT` → `SET NULL` 改 FK；现有索引同步 |
