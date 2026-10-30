"""기존 urllib HTTPS 요청의 구간별 시간 계측. 연결 재사용이나 재시도는 하지 않는다."""

from functools import partial
from http.client import HTTPSConnection
from time import perf_counter
from typing import Callable
from urllib.request import HTTPSHandler

TimingValues = dict[str, float | None]
TimingCallback = Callable[[TimingValues], None]


class _TimedHTTPSConnection(HTTPSConnection):
    def __init__(self, *args, timings: TimingValues, **kwargs):
        self._timings = timings
        super().__init__(*args, **kwargs)

    def connect(self):
        started = perf_counter()
        try:
            # DNS・TCP・TLS 및 설정된 경우 프록시 연결 준비 시간을 포함한다.
            return super().connect()
        finally:
            self._timings["connect_s"] = perf_counter() - started

    def getresponse(self):
        started = perf_counter()
        try:
            return super().getresponse()
        finally:
            # GMS 내부 대기·모델 처리와 네트워크 시간은 개별적으로 구분하지 않는다.
            self._timings["response_wait_s"] = perf_counter() - started


class TimingHTTPSHandler(HTTPSHandler):
    def __init__(self, timings: TimingValues):
        super().__init__()
        self._timings = timings

    def https_open(self, request):
        # 표준 HTTPSHandler의 TLS 검증·프록시 처리를 유지하고 연결 클래스만 계측한다.
        return self.do_open(
            partial(_TimedHTTPSConnection, timings=self._timings), request,
            context=self._context, check_hostname=self._check_hostname,
        )


def print_inspection_timing(timings: TimingValues, *, label: str = "검사") -> None:
    fields = (
        ("connect_s", "연결 준비"), ("response_wait_s", "응답 헤더 대기"),
        ("body_read_s", "본문 수신"), ("request_total_s", "요청 전체"),
    )
    values = []
    for key, name in fields:
        seconds = timings.get(key)
        values.append(f"{name}={seconds:.3f}초" if seconds is not None else f"{name}=미측정")
    print(f"[가드레일 시간: {label}] " + ", ".join(values))
