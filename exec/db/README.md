# 제출용 DB 산출물

현재 덤프 파일 없음. 빈 파일을 덤프로 표시하지 않는다.

최종 제출 시 아래 자료를 이 디렉터리에 추가한다.

| 산출물 | 내용 |
| --- | --- |
| peachtalk-demo-YYYYMMDD.dump | 검토된 제출용 DB의 PostgreSQL custom 덤프 |
| 동일 파일명.sha256 | 덤프 SHA-256 |
| restore-result.md | 추출·복원 일시, DB/확장 버전, Flyway/Alembic 이력, 데이터 범위, 복원 결과 |

기준: 소스 5bfa87cb8162f3106517322fef8f968908f6527c, Flyway V25, Alembic 0005. 현재 운영 덤프를 그대로 제출하지 않는다. 절차는 [DB 문서](../04-database.md)를 따른다.

시연자 ID·관리자 ID·포토카드 47회 준비 포함 여부·선제발화 준비 포함 여부를 restore-result에 기록한다. 비밀번호·푸시 토큰·API 키는 기록하지 않는다. 실제 시연 계정 비밀번호는 별도 전달한다.
