# botstudio-chat

봇 스튜디오의 챗봇 페이지(고객 화면)입니다. 고객이 주소로 들어와 봇과 대화합니다. 관리자 기능은 하나도 없습니다.

- Next.js 16(App Router) · React 19 · TypeScript
- 서버는 `botstudio-api` 의 챗봇용 API(`/api/chat/v1`)만 부릅니다. **공개된 것만** 내려옵니다 — 초안 그래프와 학습 전 예시 문장은 이 화면에 오지 않습니다.
- 함께 띄우는 법은 `botstudio-docker` 저장소의 README 를 봅니다. http://localhost:3300

## 주소

| 주소 | 내용 |
|---|---|
| `/` | 봇 고르기(개발 · 시연용) |
| `/{봇 ID}` | 그 봇의 채팅창. 홈페이지에는 이 주소를 붙입니다 |

## 화면 구성

- 옅은 띠 위로 흰 종이가 올라오는 틀, 가운데 날짜 칩
- 인트로: 굵은 인사말(봇 이름만 대표색) + 2칸 빠른 메뉴
- 고객 말은 알약 모양 + 보낸 시각, 봇 말은 프로필 아래 넓은 회색 풍선(문서로 답하면 근거를 함께 표시)
- 입력 폼 · 목록은 테두리 카드, 누르는 곳은 높이 44px 이상
- 확신이 부족한 말은 「○○을 도와드릴까요?」 하고 되묻고 [네, 맞아요] [아니에요] 보기를 보여 줌
- 아래 고정: [상담사 채팅] [처음으로] + 알약 입력창

색 · 둥글기 · 글자 크기 · 인사말 · 빠른 메뉴는 서버의 봇 설정(`skin` · `intro`)을 따릅니다. 관리자 페이지에서 바꾸면 여기에 반영됩니다.

## 구조

```
src/app/            layout · page(봇 고르기) · [bot]/page(채팅창) · globals.css
src/components/     ChatApp(채팅창) · icons
src/lib/api.ts      챗봇용 API 호출, 받은 봇을 엔진이 쓰는 모양으로 바꿈
src/lib/store.ts    지금 대화하는 봇
src/lib/engine.ts   대화 엔진(모듈 호출 · 되묻기 포함) — 아래 「남은 빚」 참고
src/lib/nlu.ts      엔터티 뽑기 · 인텐트 고르기(낱말 단위)
docker/             개발용 이미지 · entrypoint
```

## 남은 빚

대화 엔진(`engine.ts` 와 `nlu` · `rules` · `graph` · `catalog` · `types`)은 `botstudio-admin` 의 것과 **같은 사본**입니다. 지금은 공개된 그래프를 받아 브라우저에서 실행합니다.
엔진을 서버로 옮기면 이 폴더에는 그리는 코드만 남깁니다. 그때까지 엔진을 고칠 때는 두 저장소를 같이 고칩니다.

## 명령

```bash
docker compose exec chat npm run typecheck
docker compose exec chat npm run lint
```
