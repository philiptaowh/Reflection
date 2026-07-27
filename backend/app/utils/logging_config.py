import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path

from app.config import settings
from app.utils.request_context import get_request_id

LOG_DIR = Path(__file__).resolve().parents[2] / "logs"
LOG_DIR.mkdir(parents=True, exist_ok=True)
LOG_FILE = LOG_DIR / "app.log"


class RequestIdFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = get_request_id()
        return True


def setup_logging() -> None:
    fmt = "%(asctime)s - %(name)s - %(levelname)s - request_id=%(request_id)s - %(message)s"
    formatter = logging.Formatter(fmt)
    request_filter = RequestIdFilter()

    file_handler = RotatingFileHandler(
        LOG_FILE,
        maxBytes=10 * 1024 * 1024,   # 10 MB
        backupCount=5,
        encoding="utf-8",
    )
    file_handler.setFormatter(formatter)
    file_handler.addFilter(request_filter)

    stream_handler = logging.StreamHandler()
    stream_handler.setFormatter(formatter)
    stream_handler.addFilter(request_filter)

    root = logging.getLogger()
    root.setLevel(getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO))

    if not any(isinstance(h, RotatingFileHandler) for h in root.handlers):
        root.addHandler(file_handler)

    has_stream = any(
        isinstance(h, logging.StreamHandler) and getattr(h, "_ref_stream", False)
        for h in root.handlers
    )
    if not has_stream:
        stream_handler._ref_stream = True
        root.addHandler(stream_handler)


def get_logger(name: str) -> logging.Logger:
    return logging.getLogger(name)
