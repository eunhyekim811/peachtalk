"""장기기억 모듈 API. 담당: 윤성용

주소는 main.py에서 /memory 접두사로 연결된다.
입출력 형식은 schemas.py, 처리 로직은 service.py에 둔다.
"""

from fastapi import APIRouter

router = APIRouter()


@router.get("/ping")
def ping() -> dict[str, str]:
    """모듈 연결 확인용. 실제 기능은 S15P31C109-31 이후 추가한다."""
    return {"module": "memory"}
