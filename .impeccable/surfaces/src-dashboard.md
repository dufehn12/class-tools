---
version: 1
slug: "src-dashboard"
primary_target: "src/dashboard"
related_targets: []
---

# 첫 화면: 우리반 대시보드

Mode: Operate. 교실 TV(16:9, 3~8m)에 하루 종일 띄우는 화면, 교사는 교탁 PC 마우스.
Job: 아이들이 멀리서 "지금 무슨 시간인지"와 선생님 한마디를 읽는다. 교사는 한두 번 클릭으로 도구에 들어가거나 한마디를 고친다.

## Direction contract
THESIS: 교실 게시판을 그림책 한 장처럼. 숫자판·카드 격자 대시보드를 거부하고, 지금 수업과 한마디 두 덩어리가 화면을 차지하며 나머지는 구석에 조용히 있다.
OWN-WORLD: 연하늘 바탕, 분홍(지금)·버터(한마디)·민트(급식)·하늘(날씨) 파스텔 면이 각 영역을 통째로 칠함. 모든 테두리는 흔들리는 갈색 손그림 선(#4a3b36, SVG 변위 필터), 그림자 없음. 아이콘은 같은 선으로 직접 그린 SVG. 글꼴은 설정 글꼴(기본 나눔스퀘어라운드).
STORY: 아이는 "지금 2교시 수학, 28분 남았다", "선생님이 고맙다고 말하라고 했다"를 안다. 교사는 날씨·급식을 따로 찾지 않는다.
FIRST VIEWPORT: 위 한 줄(왼쪽 반 이름·날짜·시계, 오른쪽 날씨·미세먼지 얼굴). 가운데 왼쪽 60% 분홍 칸: 교시·과목 아주 크게, 번역 작게, 남은 시간 막대, 오른쪽에 캐릭터. 가운데 오른쪽 노란 칸: 한마디 크게(누르면 수정). 아래 왼쪽 구석 오늘 시간표 줄, 아래 오른쪽 구석 급식, 아래 가운데 교사용 작은 버튼 3개.
FORM: 교사가 고른 손그림 그림책 화풍. seed: none (pinned) "치이카와 같은 스타일의 디자인이 좋아", "시간표랑 급식은 구석에 있으면 좋겠어", 가장 크게: "지금 몇 교시·무슨 수업, 선생님 한마디". Signature move: 상태 따라 소품을 바꾸는 캐릭터(수업=연필, 쉬는 시간=컵, 점심=숟가락, 끝=손 흔들기).
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
