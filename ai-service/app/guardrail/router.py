"""입력·출력 검사(가드레일) 모듈 API. 담당: 우희연

주소는 main.py에서 /guardrail 접두사로 연결된다.
입출력 형식은 schemas.py, 처리 로직은 service.py에 둔다.
"""

from fastapi import APIRouter

router = APIRouter()


@router.get("/ping")
def ping() -> dict[str, str]:
    """모듈 연결 확인용. 실제 기능은 담당자가 추가한다."""
    return {"module": "guardrail"}
