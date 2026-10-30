"""네트워크 없이 구간별 계측·실패 시 보고·CLI 표시를 검증한다."""

from http.client import HTTPSConnection

import pytest

from app.guardrail import timing


@pytest.mark.parametrize("method,field", [("connect", "connect_s"), ("getresponse", "response_wait_s")])
@pytest.mark.parametrize("fail", [False, True])
def test_connection_hooks_measure_only_their_phase_even_on_failure(monkeypatch, method, field, fail):
    values = iter([10.0, 10.25])
    monkeypatch.setattr(timing, "perf_counter", lambda: next(values))
    marker = object()

    def operation(self):
        if fail:
            raise TimeoutError("offline failure")
        return marker

    monkeypatch.setattr(HTTPSConnection, method, operation)
    metrics = {}
    connection = timing._TimedHTTPSConnection("example.invalid", timings=metrics)
    if fail:
        with pytest.raises(TimeoutError):
            getattr(connection, method)()
    else:
        assert getattr(connection, method)() is marker
    assert metrics == {field: 0.25}


def test_https_handler_passes_tls_configuration_to_standard_transport(monkeypatch):
    metrics = {}
    handler = timing.TimingHTTPSHandler(metrics)
    marker = object()
    request = object()

    def do_open(factory, received, **options):
        assert received is request
        assert options == {"context": handler._context, "check_hostname": handler._check_hostname}
        connection = factory("example.invalid", timeout=3, **options)
        assert isinstance(connection, HTTPSConnection)
        assert connection._timings is metrics
        assert connection.timeout == 3
        return marker

    monkeypatch.setattr(handler, "do_open", do_open)
    assert handler.https_open(request) is marker


def test_timing_display_distinguishes_unknown_from_zero(capsys):
    timing.print_inspection_timing({
        "connect_s": 0.125, "response_wait_s": 1.5, "body_read_s": 0.0, "request_total_s": 1.7,
    }, label="출력 2차")
    timing.print_inspection_timing({"request_total_s": 0.3}, label="입력")
    lines = capsys.readouterr().out.splitlines()
    assert lines[0] == (
        "[가드레일 시간: 출력 2차] 연결 준비=0.125초, 응답 헤더 대기=1.500초, "
        "본문 수신=0.000초, 요청 전체=1.700초"
    )
    assert "연결 준비=미측정" in lines[1] and "요청 전체=0.300초" in lines[1]
