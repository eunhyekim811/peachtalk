# 대화 모델: GPT 6.1 Sol

관련 Jira: S15P31C109-220. 대화 모델 변경만 포함하며 페르소나와 가드레일 모델은 유지한다.

기존 ai-service/.env의 다음 세 값을 교체한다. 예시 파일만 업데이트하거나 Git에서 pull하는 것으로 기존 .env는 변경되지 않는다.

~~~dotenv
GMS_MODEL=gpt-6.1-sol
GMS_CHAT_URL=https://gms.ssafy.io/gmsapi/api.openai.com/v1/responses
GMS_PROTOCOL=responses
~~~

API 키는 기존 GMS_API_KEY를 사용하며 Git에 올리지 않는다. 설정은 캐시되므로 CLI 또는 AI 프로세스를 재시작한다. 별도 서버 배포는 이 변경에 포함되지 않는다.

기존 Responses 어댑터가 model과 input을 전달한다. 모델별 추가 생성 옵션은 활성화하지 않는다. Sonnet 비교 테스트 설정은 .env.example의 주석과 persona-sonnet.env.example에 보존한다.

검증: 공급자·설정 테스트 24개 통과. 2026-10-30 기존 로컬 GMS 키로 Responses에 짧은 연결 확인 요청을 보내 model=gpt-6.1-sol 및 비어 있지 않은 응답을 확인했다. 페르소나 품질·장기 대화 평가는 별도다.
