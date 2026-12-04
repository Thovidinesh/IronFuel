import json
import logging
import traceback
from datetime import datetime, timezone
from pathlib import Path

LOG_DIR = Path(__file__).resolve().parents[1] / "logs"
ERROR_LOG_FILE = LOG_DIR / "errors.log"

logger = logging.getLogger("ironfuel.ai")


def log_ai_error(context: str, exc: Exception, extra: dict | None = None) -> None:
    tb = traceback.format_exc()
    entry = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "context": context,
        "type": type(exc).__name__,
        "message": str(exc),
        "extra": extra or {},
        "traceback": tb,
    }

    logger.error("[%s] %s: %s\n%s", context, entry["type"], entry["message"], tb)

    try:
        LOG_DIR.mkdir(parents=True, exist_ok=True)
        with ERROR_LOG_FILE.open("a", encoding="utf-8") as f:
            f.write(json.dumps(entry) + "\n")
    except Exception as log_exc:
        logger.warning("Failed writing to ai_service/logs/errors.log: %s", log_exc)
