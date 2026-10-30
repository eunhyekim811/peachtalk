"""참고 목록에서 문장에 포함된 후보만 찾는다. 차단 여부는 GMS가 판단한다."""

import json
import unicodedata
from functools import lru_cache
from pathlib import Path

from app.core.errors import AppError

_MAX_CANDIDATES = 32
_TERMS_PATH = Path(__file__).with_name("candidate_terms.json")


def _normalize(text: str) -> str:
    return "".join(char for char in unicodedata.normalize("NFKC", text).casefold() if char.isalnum())


@lru_cache
def _candidate_terms() -> tuple[tuple[str, str], ...]:
    try:
        config = json.loads(_TERMS_PATH.read_text(encoding="utf-8"))
        terms = config["candidate_terms"]
        if not isinstance(terms, list) or not terms or any(
            not isinstance(term, str) or not _normalize(term) for term in terms
        ):
            raise ValueError("invalid candidate terms")
        unique = {}
        for term in terms:
            unique.setdefault(_normalize(term), term)
        # 긴 표현을 먼저 보내 짧은 부분 일치 후보가 전송 상한을 채우지 않게 한다.
        return tuple(sorted(unique.items(), key=lambda item: (-len(item[0]), item[0])))
    except (OSError, UnicodeError, ValueError, KeyError, TypeError):
        raise AppError("GUARDRAIL_NOT_CONFIGURED", "검사 후보 목록을 읽을 수 없습니다.", 503) from None


def find_candidate_terms(text: str) -> list[str]:
    normalized = _normalize(text)
    matches = []
    for term, original in _candidate_terms():
        if term in normalized:
            matches.append(original)
            if len(matches) == _MAX_CANDIDATES:
                break
    return matches


def build_inspection_payload(text: str) -> str:
    """원문과 참고 후보를 데이터로 전달한다. 후보가 없어도 검사를 생략하지 않는다."""
    return json.dumps(
        {"text": text, "candidate_terms": find_candidate_terms(text)},
        ensure_ascii=False,
    )
