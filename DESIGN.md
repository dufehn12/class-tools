---
name: 수업 도구
description: 교실 TV용 그림책 화면 — 연하늘 바탕, 테두리 없는 면, 화면마다 도드라지는 지금 칸 하나, 화풍 세 가지
colors:
  ink: "#4a3b36"
  ink-soft: "#75655e"
  ink-faint: "#b3a7a1"
  ground: "#f3f8fc"
  paper: "#ffffff"
  pink: "#ffd9e1"
  pink-deep: "#f28fa8"
  pink-ink: "#8a3f55"
  butter: "#fff0b0"
  butter-deep: "#ffd75e"
  butter-ink: "#6e5200"
  sky: "#cfe7f6"
  sky-deep: "#6fb5e6"
  sky-ink: "#1d5a87"
  mint: "#d6f0dc"
  mint-deep: "#7fcf95"
  mint-ink: "#2c6a3e"
  peach: "#ffe1c7"
  peach-ink: "#8a4b12"
  dust-good: "#5aa9e6"
  dust-normal: "#63bf7d"
  dust-bad: "#f3a24b"
  dust-worst: "#e46060"
typography:
  display:
    fontFamily: "var(--app-font), Malgun Gothic, sans-serif"
    fontSize: "calc(var(--u) * 9.4)"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  message:
    fontFamily: "var(--app-font), Malgun Gothic, sans-serif"
    fontSize: "calc(var(--u) * 4.4)"
    fontWeight: 800
    lineHeight: 1.32
  body:
    fontFamily: "var(--app-font), Malgun Gothic, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  translation:
    fontFamily: "Segoe UI, Arial, sans-serif"
    fontSize: "0.6em"
rounded:
  panel: "22px"
  inner: "14px"
  field: "10px"
spacing:
  u: "min(1vw, 1.7778vh)"
  gap: "calc(var(--u) * 1.6)"
components:
  button:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.inner}"
    padding: "0.6em 1.1em"
  button-primary:
    backgroundColor: "{colors.pink-deep}"
    textColor: "{colors.ink}"
    rounded: "{rounded.chip}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink-soft}"
  panel-now:
    backgroundColor: "{colors.pink}"
    textColor: "{colors.ink}"
    rounded: "{rounded.hand}"
  panel-message:
    backgroundColor: "{colors.butter}"
    textColor: "{colors.ink}"
    rounded: "{rounded.hand}"
  panel-meal:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.hand}"
  chip-selected:
    backgroundColor: "{colors.pink}"
    textColor: "{colors.ink}"
    rounded: "{rounded.chip}"
---

## Overview
교실 TV에 하루 종일 켜 두는 화면이라 그림책 한 장처럼 조용하고 다정해야 한다. 한 화면에서 도드라지는 칸은 하나(`.focal`)뿐이고 나머지는 흰 면으로 조용히 둔다. 캐릭터는 선생님이 준 그림에서 잘라 낸 PNG 10종(`public/mascots`, 교실 개인용). 3~8m 뒤 아이가 읽는 것이 기준이라 중요한 정보는 아주 크게, 나머지는 구석에 작게.

## Looks
설정 > 화면 > 화풍에서 고른다. 목록은 `src/data/looks.ts`, 색은 `src/ui/theme.css`의 `[data-look]`(html에 붙는다).

| id | 이름 | 지금 칸 | 중요한 버튼 | 고른 것 |
|---|---|---|---|---|
| `scene`(기본) | 그림책 장면 | 첫 화면·쉬는 시간은 때마다 바뀌는 그림(`public/scenes`), 도구는 연두 | 풀색 | 연두 |
| `crayon` | 색연필 | 파스텔 면 + 흔들리는 색연필 선 | 진분홍 | 분홍 |
| `board` | 칠판 | 짙은 초록 + 분필색 글자 | 노랑 | 짙은 초록 |

- 색은 직접 쓰지 말고 `--main --main-ink --main-tone --accent --sel --sel-ink`로 쓴다. 그래야 세 화풍에 함께 맞는다.
- 쉬는 시간 버튼과 1분 전 알림은 어느 화풍이든 노랑이다.
- 장면 그림은 나노바나나로 만든다(가는 갈색 손그림 선 + 옅은 파스텔, 때마다 바탕색만 다르게). 왼쪽은 글자 자리라 비워 둔다. 시간 줄은 흰 띠 위에 둔다.

## Colors
- 바탕은 연하늘 `ground`. 크림색 바탕은 쓰지 않는다.
- 파스텔 면이 영역을 통째로 칠한다: 버터 = 선생님 한마디, 민트 = 점심, 하늘 = 쉬는 시간·다음 날 시간표. 파스텔은 모둠·분단·낱말 묶음처럼 서로 구별할 때만 쓰고, 뜻 없이 번갈아 칠하지 않는다.
- 글자는 갈색 `ink`(회색 대신). 면 위 보조 글자는 그 면의 `*-ink`.
- 미세먼지는 환경부 색 관례(파랑 좋음 / 초록 보통 / 주황 나쁨 / 빨강 매우 나쁨)를 얼굴 그림과 함께.

## Typography
- 설정에서 고르는 아이용 한글 글꼴(기본 나눔스퀘어라운드). 굵기는 400과 800 두 단계만.
- 러시아어·베트남어 번역은 `[lang]:not(:lang(ko))`로 Segoe UI.
- 대시보드 글자 크기는 `--u`(16:9 화면 폭의 1%)에 비례. 과목 이름은 길이에 따라 9.4u / 7u / 5.4u.
- 한글은 `word-break: keep-all`로 단어 중간에서 끊지 않는다.

## Layout
- 대시보드: 위 한 줄(큰 시계·날짜·반 / 다가오는 날 / 날씨), 가운데 지금 칸(60%) + 한마디 칸, 그 아래 시간표 + 급식, 맨 아래 도구 줄(꺼내 둔 도구 최대 5개 + 도구 모음 + 쉬는 시간). 수업이 끝나면 다음 수업일 시간표·급식을 보여 준다.
- 도구 화면: `src/ui/tool.ts`의 `toolFrame`(위 한 줄 제목·버튼 + 큰 무대). 왼쪽 위 150px은 화면 옮기기 버튼, 오른쪽 아래 150×50px은 쉬는 시간 버튼 자리.
- 화면 비율이 세로로 길면 한 줄씩 쌓는다.
- 설정: 왼쪽 세로 탭 5개(우리 반·하루·화면·도구·백업)와 찾기 칸.

## Elevation & Depth
그림자를 쓰지 않는다. 깊이는 면 색으로만. 모달 뒤 배경은 갈색 반투명.

## Shapes
- 큰 칸 22px(`--r`), 그 안의 칸과 버튼 14px(`--r-in`). 테두리는 입력칸(`--field`)에만.
- 흔들리는 선(`#ct-wobble`)은 색연필 화풍의 지금 칸과 시간표의 지금 교시에만.
- 흰 칸 위의 버튼은 `--btn: var(--soft)`로 연하늘을 준다.
- 아이콘은 `src/ui/icons.ts`의 32px 격자 2.4px 선 아이콘. 이모지를 아이콘으로 쓰지 않는다(교사가 직접 넣는 할 일 아이콘만 예외).

## Components
- 캐릭터 `mascotSvg(id)`: 그림 파일만 쓴다. 코드로 그린 소품을 겹치지 않는다. 그림이라 표정은 바뀌지 않는다.
- 소음 테마 4종(햇살 다락방 / 거울 호수 / 반딧불 밤 / 조용히 피는 꽃): 외곽선 없는 평면 과슈·종이 오림 그림책 일러스트(`public/noise/*.webp`, 공기 원근·부드러운 빛)로 구성한다. 조용하면 좋은 일이 쌓이고(이야기 조각·연꽃·반딧불·꽃밭), 시끄러우면 멈추거나 흩어지며 벌은 없다. 아래 가운데 어두운 반투명 캡슐(`rgba(24,32,44,0.74)`, 3단계는 테라코타 `rgba(176,98,68,0.9)`)과 왼쪽 4단계 점으로 안내한다. 단계 전환은 시끄러워질 때 0.6초, 조용해질 때 2.5초(최소 1.5초 유지)이며, 소음 테마에는 흔들리는 선(`#ct-wobble`)과 가우시안 블러를 쓰지 않는다.
- 쉬는 시간(`breakScreen.css`): 100u 구도를 가운데 두고 왼쪽 시계 32u, 오른쪽 할 일 53u. 배경 `scenes/break-yard.webp`는 가운데가 빈 하늘, 아래 20%가 모래 바닥이라 카드가 그림을 가리지 않는다(첫 화면 칸은 `scenes/break.webp`). 다 한 일은 왼쪽 그림을 남기고 오른쪽 동그라미에 체크, 놀이 안내는 맨 아래 크림색. 3분 전부터 고리만 갈색.
- 타이머가 가는 동안은 길(`.timer-road`): 남은 길이 남은 시간. 캐릭터는 전체 시간을 30번에 나눠 통통 뛰고 쉰다. 마지막 1분은 주황, 10초는 분홍. 그림책 장면에서만 나무집 배경(`scenes/road.webp`)이 깔리고 그 문 앞이 도착이다.
- 타이머의 다른 모양은 줄어드는 원(`.timer-pie`): 색칠한 만큼이 남은 시간이고 눈금은 1분(30분이 넘으면 5분)마다. 색 바뀜은 길과 같다.
- 한마디는 칸을 눌러 그 자리에서 고친다(Enter 저장, Esc 취소, 오늘 하루만).

## Do's and Don'ts
- Do: 화면마다 `.focal` 칸 하나, 중요한 버튼(`primary`) 하나.
- Do: 하루 종일 켜 두는 화면이니 움직임은 숨 쉬듯 느리게.
- Don't: 흰 카드 + 연한 그림자, 그라데이션, 유리 효과, 이모지 아이콘.
- Don't: 회색 글자. 보조 글자는 `ink-soft` 또는 면의 `*-ink`.
