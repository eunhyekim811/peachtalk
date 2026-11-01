"""후보 추출과 전송 데이터만 검증한다. 실제 탐지 정확도 검사가 아니다."""

import json

import pytest

from app.core.errors import AppError
from app.guardrail import term_candidates


@pytest.mark.parametrize("text,candidate", [
    ("오늘 닭볶음탕 먹었어", "음탕"),
    ("청소용 걸레 가져와", "걸레"),
    ("구멍이 났어", "구멍"),
    ("샤갈의 그림", "샤갈"),
    ("너 Q U D T L S!", "qudtls"),
    ("ｑｕｄｔｌｓ", "qudtls"),
])
def test_imported_list_finds_reference_candidates_without_changing_original(text, candidate):
    payload = json.loads(term_candidates.build_inspection_payload(text))
    assert payload["text"] == text
    assert candidate in payload["candidate_terms"]
    assert set(payload) == {"text", "candidate_terms"}


def test_candidate_count_is_bounded_and_longer_matches_have_priority(monkeypatch):
    entries = tuple(("가" * size, "가" * size) for size in range(40, 0, -1))
    monkeypatch.setattr(term_candidates, "_candidate_terms", lambda: entries)
    matches = term_candidates.find_candidate_terms("가" * 40)
    assert len(matches) == 32
    assert matches[0] == "가" * 40
    assert matches[-1] == "가" * 9


@pytest.mark.parametrize("content", ["not json", '{"candidate_terms":[]}', '{"candidate_terms":[null]}'])
def test_invalid_candidate_file_is_configuration_error(tmp_path, monkeypatch, content):
    config = tmp_path / "candidates.json"
    config.write_text(content, encoding="utf-8")
    monkeypatch.setattr(term_candidates, "_TERMS_PATH", config)
    term_candidates._candidate_terms.cache_clear()
    try:
        with pytest.raises(AppError) as error:
            term_candidates.build_inspection_payload("검사 문장")
        assert error.value.code == "GUARDRAIL_NOT_CONFIGURED"
    finally:
        term_candidates._candidate_terms.cache_clear()
