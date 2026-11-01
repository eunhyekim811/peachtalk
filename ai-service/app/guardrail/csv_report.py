"""가드레일 검사별 시간·사용량·판정을 실행별 CSV에 기록한다."""

import csv
import logging
from datetime import datetime
from pathlib import Path
from threading import Lock
from uuid import uuid4
from zoneinfo import ZoneInfo

REPORT_DIR = Path(__file__).with_name("report")
FIELDS = (
    "timestamp", "session_id", "turn_id", "phase", "model", "status", "blocked", "reason", "error_code",
    "inspection_total_s", "connect_s", "response_wait_s", "body_read_s", "request_total_s", "connection_reused",
    "prompt_tokens", "completion_tokens", "total_tokens", "reasoning_tokens", "cached_tokens",
)
_WRITE_LOCK = Lock()
_REPORT_LOCK = Lock()
_report = None
logger = logging.getLogger(__name__)


def _now() -> datetime:
    return datetime.now(ZoneInfo("Asia/Seoul"))


def _cell(value):
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, float):
        return f"{value:.6f}"
    if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@")):
        return "'" + value
    return value


class CsvReport:
    def __init__(self):
        self.session_id = uuid4().hex
        self.path = REPORT_DIR / f"guardrail-{_now():%Y%m%d-%H%M%S}-{self.session_id[:8]}.csv"

    def append(self, row: dict) -> None:
        record = {"timestamp": _now().isoformat(timespec="milliseconds"), "session_id": self.session_id, **row}
        try:
            with _WRITE_LOCK:
                self.path.parent.mkdir(parents=True, exist_ok=True)
                needs_header = not self.path.exists() or self.path.stat().st_size == 0
                # Excel에서 한글을 읽도록 BOM을 넣고 각 행을 쓴 뒤 파일을 닫는다.
                with self.path.open("a", encoding="utf-8-sig", newline="") as output:
                    writer = csv.DictWriter(output, fieldnames=FIELDS)
                    if needs_header:
                        writer.writeheader()
                    writer.writerow({field: _cell(record.get(field)) for field in FIELDS})
        except (OSError, csv.Error) as error:
            # 기록 실패를 콘텐츠 통과·차단 판정으로 바꾸지 않는다.
            logger.error("가드레일 CSV 기록 실패 (%s)", type(error).__name__)


def get_csv_report() -> CsvReport:
    global _report
    with _REPORT_LOCK:
        if _report is None:
            _report = CsvReport()
        return _report
