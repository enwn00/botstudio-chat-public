# botstudio-chat

[![CI](https://github.com/enwn00/botstudio-chat-public/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/enwn00/botstudio-chat-public/actions/workflows/check.yml)

> **전체에서 맡는 일**
> - 봇 스튜디오(시나리오 + 문서 답 챗봇을 만드는 도구)에서 **챗봇 페이지**(고객 화면)를 맡습니다.
> - 대화 실행 서비스(`botstudio-runtime`)의 대화 API 만 부르고, 받은 메시지 · 입력 폼 · 목록을 그립니다.
> - 시나리오를 실행하는 코드는 이 화면에 없습니다.
>
> 전체 구조 · 띄우는 법 · 잰 값은 [botstudio-docker README](https://github.com/enwn00/botstudio-docker-public#readme)에 있습니다.

봇 스튜디오의 챗봇 페이지(고객 화면)입니다. 고객이 주소로 들어와 봇과 대화합니다. 관리자 기능은 하나도 없습니다.

- Next.js 16(App Router) · React 19 · TypeScript
- **대화 실행 서비스(`botstudio-runtime`)의 대화 API 만 부릅니다.** 말을 보내고, 봇이 한 말과 지금 기다리는 것을 받아 그립니다.
- 이 화면에는 시나리오 그래프도, 그것을 실행하는 엔진도 없습니다. 브라우저로 내려오는 것은 채팅창을 그리는 데 필요한 것(스킨 · 인트로)과 대화 메시지뿐입니다.
- 함께 띄우는 법은 `botstudio-docker` 저장소의 README 를 봅니다. http://localhost:3300

## 주소

| 주소 | 내용 |
|---|---|
| `/` | 봇 고르기(개발 · 시연용) |
| `/{봇 ID}` | 그 봇의 채팅창. 홈페이지에는 이 주소를 붙입니다 |
| `/runtime/v1/*` | 브라우저가 부르는 대화 API. Next.js 가 실행 서비스의 `/v1/*` 로 넘깁니다(`next.config.ts`). 실행 서비스의 내부 API 는 넘기지 않습니다. 요청과 응답의 모양은 `/runtime/v1/openapi.json`(실행 서비스가 내주는 계약 문서)에 있고, 이 저장소의 `src/lib/api.ts` 가 그 모양을 씁니다 |

## 화면 구성

- 옅은 띠 위로 흰 종이가 올라오는 틀, 가운데 날짜 칩
- 인트로: 굵은 인사말(봇 이름만 대표색) + 2칸 빠른 메뉴
- 고객 말은 알약 모양 + 보낸 시각, 봇 말은 프로필 아래 넓은 회색 풍선(문서로 답하면 근거를 함께 표시)
- 확신이 부족한 말은 「○○을 도와드릴까요?」 하고 되묻고 [네, 맞아요] [아니에요] 보기를 보여 줌
- 입력 폼 · 목록은 테두리 카드, 누르는 곳은 높이 44px 이상
- 아래 고정: [상담사 채팅] [처음으로] + 알약 입력창

색 · 둥글기 · 글자 크기 · 인사말 · 빠른 메뉴는 관리자 페이지의 「스킨 · 인트로」에서 정한 것을 따릅니다. 저장하면 릴리스로 실행 서비스에 넘어가고, 채팅창을 새로 열면 바뀐 모습으로 보입니다.

## 구조

```
src/app/            layout · page(봇 고르기) · [bot]/page(채팅창) · globals.css
src/components/     ChatApp(채팅창) · icons
src/lib/api.ts      대화 API 호출과 응답의 모양
docker/             개발용 이미지 · entrypoint
```

## 화면이 들고 있는 것

대화 상태(어디까지 왔는지, 변수, 기다리는 것)는 실행 서비스가 저장합니다. 화면이 들고 있는 것은 셋뿐입니다.

- 대화 세션 ID 와 마지막으로 받은 메시지 목록
- 입력 폼에 치는 중인 값 — 내기 전까지만. 다른 것을 물어 폼이 아래로 다시 내려와도 치던 값은 남습니다
- 고객이 보낸 말의 시각

「앞 항목이 ○○일 때만 보이는 항목」은 치는 동안 화면에서 판단하고, 낼 때 서버가 다시 검사합니다. 필수 · 숫자 · 휴대폰 인증 같은 검사는 모두 서버가 합니다.

## 명령

```bash
docker compose exec chat npm run typecheck
docker compose exec chat npm run lint
docker compose exec chat npm test            # 대화 API 를 부르는 곳의 테스트(보내는 주소 · 실패했을 때의 문장) — 화면 동작(E2E)은 보지 않는다
```
