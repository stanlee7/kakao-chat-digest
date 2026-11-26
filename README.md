# kakao-chat-digest

카카오톡 대화 내보내기 txt를 읽어 **발언자별 수, 날짜별 흐름, 운영자 발언 인용, 할 일 표**로 정리하는 Claude Code 스킬과 파서입니다. 의존성 없이 node 18 이상만 있으면 됩니다.

단톡방(모임, 스터디, 수업)을 끝까지 읽고 배울 것을 문서로 만들 때 쓰려고 만들었습니다. 파서가 숫자를 세고, 읽는 일과 판단은 Claude가 합니다.

## 쓰는 법

```bash
# 표 한 장만 보기
node digest.mjs 대화.txt --operator 운영자이름

# 실명을 참가자A, B로 바꾸고, 200줄씩 끊어 읽기용 파일까지 만들기
node digest.mjs 대화.txt --anon --operator 운영자이름 --out out --lines 200
```

| 옵션 | 뜻 |
|---|---|
| `--operator 이름,이름` | 운영자. 이 사람의 긴 발언을 인용하고 할 일 후보를 고름 |
| `--anon` | 실명을 참가자A, 참가자B로 바꿈(`@이름` 언급도 함께) |
| `--out 폴더` | `정리.md`, `발언목록.txt`, 조각 파일을 저장 |
| `--lines N` | 발언목록을 N줄씩 끊어 `읽기_01.txt`부터 저장 |
| `--quotes N` | 운영자 인용 개수(기본 10) |

Claude Code 스킬로 쓰려면 `skills/kakao-chat-digest/` 폴더를 `~/.claude/skills/`에 복사하고, 대화 txt를 주며 「카톡 대화 정리해 줘」라고 하면 됩니다.

## 지원하는 형식

| 형식 | 예 |
|---|---|
| PC, 맥 | `[이름] [오전 9:00] 내용` 그리고 `--------------- 2026년 11월 24일 화요일 ---------------` |
| 모바일 | `2026년 11월 24일 오전 9:00, 이름 : 내용` |
| 점 표기 | `2026. 11. 24. 오전 9:00, 이름 : 내용` |

기종과 앱 버전에 따라 다른 형식이 있을 수 있습니다. 그 경우 읽은 발언이 `0건`으로 나오며, 첫 몇 줄을 이슈로 알려 주세요(실명은 지우고).

## 시험 결과

`examples/`의 대화는 **지어낸 예시**입니다. 모바일 형식과 PC 형식으로 같은 내용을 만들어 돌렸고, 두 결과가 같습니다(`npm test`, 9개 통과).

`node digest.mjs examples/mobile.txt --anon --operator 김하나` 결과 중 일부:

| 발언자 | 글 | 사진 등 | 글자 수 |
|---|---:|---:|---:|
| 참가자A | 3 | 0 | 99 |
| 참가자B | 2 | 0 | 12 |
| 참가자C | 1 | 1 | 17 |

| 날짜 | 요일 | 건수 | 발언자 수 |
|---|---|---:|---:|
| 2026-11-24 | 화 | 5 | 3 |
| 2026-11-25 | 수 | 2 | 2 |

눈으로 볼 곳 세 가지:
1. **여러 줄 메시지**: 줄바꿈이 있는 공지는 한 발언으로 묶입니다(2026-11-25 13:10의 세 줄이 1건).
2. **시스템 줄**: 「님이 들어왔습니다」, 「님이 나갔습니다」는 세지 않습니다(전체 7건).
3. **실명 가리기**: `--anon`이면 결과 어디에도 원래 이름이 남지 않습니다(시험으로 확인).

## 한계

- 할 일 표는 키워드(`해주세요`, `까지`, `제출`, `마감` 등)로 고른 후보이며 상태는 `미확인`입니다. 끝까지 읽고 사람이 확인해야 합니다.
- 입장, 퇴장 문구가 본문 마지막 줄과 똑같이 끝나는 드문 경우는 시스템 줄로 처리됩니다.
- 사진, 이모티콘, 삭제된 메시지는 글이 아니라 「사진 등」으로 셉니다.
- 대화에는 개인정보가 들어 있습니다. 정리 문서를 공개하기 전에는 `--anon`을 쓰고 한 번 더 읽어 보세요.

## English (short)

Parses a KakaoTalk chat export (.txt, mobile or PC style) and prints per-speaker counts, a per-day timeline, quotes from the host, and a to-do candidate table. Zero dependencies, Node 18+. `--anon` replaces real names with Participant A, B. The bundled Claude Code skill makes Claude read the whole chat in 200-line chunks before writing the summary. Sample chats are fictional. MIT license.

## 라이선스

MIT
