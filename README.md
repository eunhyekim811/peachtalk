# 피치톡

캐릭터 페르소나와 장기 대화 기억을 활용하는 AI 팬채팅 서비스입니다.

## 프로젝트 문서

- [현재 요구명세서](docs/specs/spec_latest.md)
- [현재 아키텍처](docs/architecture/architecture_latest.md)
- [팀 구성과 담당](docs/team.md)
- [Git과 Jira 협업 규칙](CONTRIBUTING.md)
- [인프라 Jira 스토리 참조 기준](infra/docs/jira-story-map.md)
- [페르소나 대화 평가 기준](ai-service/app/persona/EVALUATION.md)
- [공통 기억 사례의 페르소나 채점 기준](ai-service/docs/persona-memory-evaluation.md)

## Codex 시작하기

1. 설정이 반영된 저장소를 받고, 각자 복제한 저장소 루트를 Codex 프로젝트로 엽니다.
2. 새 채팅에서 아래 적용 확인 요청을 실행합니다.
3. 개인 선호사항이 필요하면 루트에 `AGENTS.local.md`를 작성합니다.
4. Jira를 사용하려면 Atlassian을 설치하고 본인 계정으로 인증합니다.

| 파일 | 역할 |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Codex가 읽는 프로젝트 맥락과 작업 규칙 |
| [update-docs 스킬](.agents/skills/update-docs/SKILL.md) | 문서 갱신 시 사용하는 전체 절차 |
| `AGENTS.local.md` | 개인 선호사항. Git 제외, 없으면 생략 |
| `.gitignore` | 개인 설정 파일의 Git 제외 규칙 |

Codex 지침과 스킬은 Claude 파일 없이 사용할 수 있습니다. Claude 사용자는 기존 `CLAUDE.md`와 `.claude/skills/update-docs/SKILL.md`를 계속 사용합니다. `SKILL.md`는 Claude에도 있던 파일이며, Codex용은 `.agents/skills/` 경로에 있습니다.

## 개인 설정

`AGENTS.local.md`에 담당 분야, 설명 방식, 작업 환경 등 필요한 선호사항만 적습니다. 기존 파일은 덮어쓰지 않습니다.

```markdown
# 개인용 Codex 설정

<!-- 필요한 선호사항만 작성합니다. 인증키와 토큰은 적지 않습니다. -->
- 설명은 한국어로 간결하게 작성한다.
```

이 파일명은 Codex 내장 자동 탐색 이름이 아니라 `AGENTS.md`에서 직접 읽도록 지정한 저장소 관례입니다. `CLAUDE.local.md`는 Codex에서 자동 적용하지 않습니다. 모든 저장소에 적용할 개인 규칙은 사용자 홈의 `.codex/AGENTS.md`에 둘 수 있습니다.

`AGENTS.override.md`는 같은 폴더의 `AGENTS.md`를 대체하므로 개인 설정을 추가하는 용도로 만들지 않습니다.

Git 제외 여부는 다음 명령으로 확인합니다. 첫 명령은 제외 규칙을 출력하고, 둘째 명령은 개인 파일을 추적하지 않으면 출력이 없습니다. `.gitignore`는 AI의 읽기를 차단하지 않으며, 이미 추적된 파일의 추적을 해제하지도 않습니다.

```powershell
git check-ignore -v -- CLAUDE.local.md AGENTS.local.md
git ls-files -- CLAUDE.local.md AGENTS.local.md
```

## 적용 확인

프로젝트 루트에서 새 채팅을 열고 다음처럼 요청합니다.

```text
파일을 수정하지 말고 AGENTS.md와 개인 설정을 읽어 적용 규칙을 요약해줘.
팀·아키텍처 문서 경로, dev 직접 push 금지, Jira 기준 진행 상황 판단,
문서 변경 전 사용자 확인 규칙을 설명해줘.
update-docs 스킬이 인식되는지 확인하고 갱신 절차만 설명해줘.
실제 문서 수정이나 archive 복사는 하지 마.
```

개인 선호사항이 반영되는지도 확인합니다. 설정을 바꾸면 새 채팅을 열거나 다시 읽도록 요청합니다. 스킬이 보이지 않으면 프로젝트 경로와 파일 위치를 확인하고 Codex를 재시작합니다. 스킬 본문은 작업에 필요할 때 읽으므로 매번 모두 자동 포함되지는 않습니다.

## 문서 갱신

결정 사항이 바뀐 세션에서 다음처럼 요청합니다.

```text
$update-docs 이번 대화에서 확정된 결정 사항을 문서에 반영할 수 있게 정리해줘.
```

스킬은 변경 목록을 보여 주고 사용자 확인을 받습니다. 영향받는 현재 버전만 `archive/`에 복사하고 `_latest`의 본문·버전·날짜·변경 이력을 갱신합니다. 기존 보관 파일은 덮어쓰지 않으며 PNG 수정은 사람에게 안내합니다. 담당표 변경은 영향을 알리고 자동 커밋하지 않습니다. 제품 결정이 그대로인 도구 설정 변경만으로 명세서 버전을 올리지 않습니다.

## Atlassian MCP

팀원마다 Atlassian 설치와 계정 인증이 필요하며, 저장소 파일로 인증이 공유되지는 않습니다. 사이트는 [SSAFY Jira](https://ssafy.atlassian.net), 프로젝트 키는 `S15P31C109`입니다.

```text
Atlassian 연결과 S15P31C109 프로젝트의 조회 권한을 확인해줘.
project = S15P31C109 AND assignee = currentUser()
위 JQL로 내 이슈를 조회하고 이슈는 변경하지 마.
```

사이트 접근과 실제 조회 성공을 확인합니다. 본인 이슈가 0개여도 연결 실패를 뜻하지 않습니다. 실패하면 인증 상태와 계정의 프로젝트 권한을 확인합니다. Jira 생성·수정·상태 변경은 사용자 요청과 내용 확인 후 진행합니다.

## 설정 유지와 팀 공유

Codex 규칙은 `AGENTS.md`, 갱신 절차는 `.agents/skills/update-docs/SKILL.md`에서 관리합니다. 팀 공통 정책을 바꾸면 기존 Claude 대응 파일도 함께 검토합니다. 공용 프로젝트 문서와 협업 규칙은 위 링크를 기준으로 합니다.

이 README와 설정 파일은 `CONTRIBUTING.md`의 티켓·커밋·MR 절차로 공유합니다. 로컬 변경은 저장소에 반영하기 전까지 팀원에게 자동 전달되지 않습니다. 개인 파일과 인증 정보는 공유하지 않습니다.

2026-10-20 기준 현재 환경에서 스킬 발견, 참조 경로, 개인 파일 Git 제외와 대상 Jira 프로젝트의 조회를 확인했습니다. 새 팀원의 인증, 새 세션의 자동 지침 적용과 실제 문서 갱신 전체 동작은 각 환경에서 확인해야 합니다.

공식 문서: [프로젝트 지침 탐색](https://learn.chatgpt.com/docs/agent-configuration/agents-md), [스킬 탐색과 호출](https://learn.chatgpt.com/docs/build-skills).
