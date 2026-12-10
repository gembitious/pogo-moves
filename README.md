# POGO-MOVES

고 배틀리그(GO Battle League)를 위한 포켓몬 GO 도구 모음. 한국어 / English.

배틀 시뮬레이터가 아니라, **공개 공식으로 직접 계산**하는 가벼운(페이지당 코드 JS ~14–20KB gzip)
한국어 친화 도구입니다 — 기술 데이터 시각화에 더해 IV 랭크·데미지·브레이크포인트·팀 약점까지.

## 기능

- **기술 차트** — 노말 기술(`/[lang]/fast`)과 스페셜 기술(`/[lang]`)은 URL이 따로인 두 페이지지만
  내비에서는 "기술 차트" 한 항목이고, 차트 위의 `노말 | 스페셜` 세그먼트(링크)로 오갑니다.
  - **노말 기술 (Fast)** — DPT × EPT 산점도 + 가치 등고선(`DPT·EPT^1.5`). 겹치는 점은 타입색
    클러스터 글리프로 묶고, 호버/탭하면 스킬 스펙이 펼쳐집니다.
  - **스페셜 기술 (Charged)** — PvP는 에너지 × DPE(`DPE/에너지 = 1/35`, 영어는 Energy), PvE는
    DPS × DPE 산점도 (`PvP | PvE` 세그먼트)
- **타입 상성표** — 18×18 공격/방어 상성 매트릭스 (서버 렌더 + 키보드 탐색)
- **포켓몬 페이지** (`/[lang]/pokemon`) — 검색 → 스프라이트·타입·종족값, 리그(GL/UL/ML) 점수·
  추천 기술(★)·매치업(유리/불리)·진화·방어 상성. 그리고:
  - **2종 비교** — 종족값(미러 바)·타입·리그 점수·기술셋 나란히 (`?c=`로 공유)
  - **IV 랭크 체커** — CP캡 내 4096조합을 벌크(스탯프로덕트)로 정렬, 내 IV 순위·CMP·인게임 검색 문자열
  - **무브 카운트** — 평타 → 차지 발동 타수 매트릭스
  - **브레이크포인트** — 비교 뷰에서 평타 매치업 데미지 + 다음 BP (정확한 PvP 데미지 공식)
  - **그림자 보정** — 적격 포켓몬 ×1.2 공격 / ×0.833 방어를 브레이크포인트에 반영
- **기술 도감** (`/[lang]/move`) — 기술 상세 스펙 + 그 기술을 쓰는 포켓몬 + 리그별 추천 채택
- **팀 커버리지** (`/[lang]/team`) — 2~6마리의 **공통 약점 그리드** + 자속 공격 커버리지 (`?t=`로 공유)

## 자체 계산 (시뮬레이션 아님)

pvpoke 같은 배틀 엔진을 흉내내지 않고, 표준 공개 공식으로 **우리가 직접** 계산합니다 — 외부
의존·라이선스 없이, 한국어 UX와 시각화에 집중:

| 영역 | 소스 |
| --- | --- |
| IV 랭킹 · 스탯프로덕트 · CMP | `lib/ivRank.ts` + `lib/cpm.ts` (CPM·CP 공식) |
| 데미지 · 브레이크포인트 | `lib/damage.ts` (pvpoke `DamageCalculator`의 정확한 상수) |
| 타입 커버리지 · 약점 | `lib/teamCoverage.ts` (상성 매트릭스) |
| 파생 무브 스탯(dpt/ept/dpe/dps) | `lib/formulas.ts` |

리그 랭킹·추천 무브셋·매치업(유리/불리)은 pvpoke가 공개한 데이터를 가공해 **표시**합니다
(`lib/rankings.ts`, `scripts/build-rankings.ts`). 즉 랭킹 데이터는 pvpoke 산출물, 계산 도구는 자체 구현입니다.

## 기술 스택

- [Astro](https://astro.build) (정적 생성, islands 아키텍처)
- 인터랙티브 뷰는 [Preact](https://preactjs.com) islands · 순수 CSS (프레임워크 없음)
- 전송량(gzip): 코드 JS 페이지당 14–20KB(preact 런타임 포함, 가장 큰 island는 차트 ~7.3KB) +
  무브 데이터 청크 12KB(차트·기술·포켓몬 페이지가 공유, 한 번 받으면 캐시) · HTML+CSS 7–10KB
- CSS는 컴포넌트 옆에 두고(`components/<Name>.css`) 그 컴포넌트가 import → 페이지는 자기가
  쓰는 스타일만 받습니다(전역은 `styles/global.css`의 토큰·리셋·셸과, 공통 컨트롤
  `styles/controls.css`의 세그먼트 `.seg`·버튼 `.btn`·입력 `.input` — 사용법은 그 파일 머리 주석)
- 내비: 넓은 화면에서는 헤더의 텍스트 탭, 640px 이하에서는 같은 링크가 화면 아래 탭 바가 됩니다
  (기술 차트 · 기술 도감 · 포켓몬 · 팀 · 상성표). 언어 전환은 헤더 오른쪽의 `한국어 English`
- PWA(오프라인 service worker) · 한국어/English · `vitest` 단위 테스트 · Playwright 스모크(e2e)

## 개발

```bash
npm install
npm run dev        # 개발 서버
npm run build      # 정적 빌드 -> dist/
npm run preview    # 빌드 결과 미리보기
npm run check      # 타입 체크 (astro check)
npm test           # 단위 테스트 (vitest)
npm run e2e        # 브라우저 스모크 테스트 (Playwright — 먼저 npm run build)
npm run check-data # 데이터 무결성 검사
```

e2e는 빌드된 `dist/`를 `astro preview`로 띄워 데스크톱·터치(모바일) 두 프로필로 URL 상태 복원,
검색, 차트 줌/클러스터, 내비게이션을 확인합니다. 처음 한 번 `npx playwright install chromium` 필요.

## 구조

```
src/
  data/
    moves.json        # 기술 데이터 (원시 스탯만 — 파생값은 계산)
    i18n/{ko,en}.json # UI 문자열 + 타입명 (단일 출처)
  lib/                   # 순수 로직 (DOM·프레임워크 의존 없음, *.test.ts 동반)
    formulas.ts          # 원시 스탯 -> dpt/ept/dpe/dps + 무브 카운트, 무브 타입 정의
    damage.ts            # 정확한 PvP 데미지·브레이크포인트 공식
    ivRank.ts, cpm.ts    # IV 랭킹·CMP·검색 문자열 / CP Multiplier 표(생성물)
    teamCoverage.ts      # 팀 약점·공격 커버리지 (상성 기반)
    typeEffectiveness.ts # canonical 상성 관계 -> 18×18 매트릭스, 배율 상수
    moves.ts             # moves.json 로드 + id 조회 (island들이 공유하는 데이터 청크)
    moveStats.ts         # 무브 스탯 읽기 문구 (툴팁·패널·행 공용)
    chartConfig.ts, moveChart.ts  # 차트 축/등고선 / 무브→점 매핑
    chartLayout.ts       # 차트 기하: 투영·줌 클램프·클러스터링·라벨 배치
    leagues.ts, rankings.ts       # 리그 정의·CP 캡 / pvpoke 리그 랭킹 lazy 로더
    pokemonIndex.ts      # 슬림 포켓몬 인덱스/역인덱스 lazy 로더 (public/data)
    routes.ts, pages.ts  # 에셋·페이지 링크 / 페이지 목록(사이트맵)·내비 항목(NAV)
    urlState.ts, i18n.ts, types.ts
  hooks/
    usePokemonIndex.ts, useLeague.ts   # 인덱스 lazy 로드 / 리그 선택 + 랭킹
    useZoomPan.ts, useElementSize.ts   # 차트 휠·드래그·핀치 / 컨테이너 크기
  components/            # 각 컴포넌트의 스타일은 같은 이름의 .css
    MoveExplorer.tsx     # 차트 페이지 island: 필터·모드·포켓몬 하이라이트 상태
    MoveChart.tsx        # SVG 산점도 + 클러스터 글리프/팝오버
    MoveList.tsx, MovePanel.tsx   # 목록 뷰(정렬·비교) / 무브→포켓몬 패널
    PokemonExplorer.tsx  # 포켓몬 페이지 island — 비교·IV·무브카운트·그림자 통합
    PokemonCompare.tsx   # 2종 비교 + 브레이크포인트
    IvChecker.tsx, TeamCoverage.tsx, MovePage.tsx
    PokemonSearch.tsx, PokeCard.tsx, PokeSprite.tsx, MoveRow.tsx
    TypeBadge.tsx, TypeIcon.tsx, LeagueBar.tsx, LoadError.tsx
    TypeChart.astro      # 상성표 (서버 렌더, JS 0)
    Nav.astro
  layouts/Base.astro     # 메타/OG · PWA · service worker 등록
  styles/global.css      # 토큰·리셋·페이지 셸 (나머지 CSS는 컴포넌트 옆)
  styles/controls.css    # 공통 컨트롤: 세그먼트·버튼·입력 (global.css가 import)
  pages/[lang]/          # /ko, /en · index(=charged), fast, move, pokemon, team, type
  pages/sitemap.xml.ts
e2e/                     # Playwright 스모크 테스트
test/                    # 데이터 검증기 테스트 (커밋된 데이터 포함)
scripts/                                 # 데이터 파이프라인 (TypeScript, `node`로 직접 실행)
  build-data.ts                          # GAME_MASTER -> moves.json 스탯 갱신 (시즌 파이프라인)
  build-pokemon-index.ts                 # pvpoke 로스터 -> 슬림 인덱스/역인덱스 (drift 리포트)
  build-rankings.ts                      # pvpoke 리그 랭킹 슬림화 (-> public/data)
  build-cpm.ts                           # PokeMiners 게임마스터 -> CPM 표 (lib/cpm.ts)
  check-data.ts / guard-data.ts          # 스키마 검증 / 규모 급감 차단
  data-change-summary.ts                 # 주간 갱신 PR 본문 요약
  fetch-pokemon-images.ts / build-pokemon-images.ts  # 스프라이트
  lib/validate.ts                        # 데이터 스키마 검증기 (빌더·check-data·테스트 공용)
  lib/files.ts, lib/sources.ts           # 데이터 파일 경로 / 원천 URL·--source 로딩
```

## 데이터 모델

기술 한 건은 **원시 스탯만** 저장하고, `dpt`·`ept`·`dpe`·`dps` 같은 파생값은
`src/lib/formulas.ts`에서 계산합니다(저장하지 않음 → 단일 출처).

```json
{
  "id": "acid_spray",
  "name": "애시드봄",
  "nameEn": "Acid Spray",
  "type": "poison",
  "pvp": { "power": 20, "energy": 45, "buffs": [0, -2], "buffTarget": "opponent", "buffApplyChance": 1 },
  "pve": { "power": 20, "energy": 50, "duration": 3, "damageWindowStart": 2.1, "damageWindowEnd": 2.8 }
}
```

타입 상성표도 손으로 적은 매트릭스가 아니라, `typeEffectiveness.ts`의
공격 관계 정의(약점/저항/무효)에서 계산됩니다. 포켓몬 GO에는 무효가 없어
본가의 ×0이 2중 저항(×0.39)이 됩니다.

## 데이터 파이프라인 (시즌 업데이트)

기술 스탯은 손으로 고치지 않고 원천 GAME_MASTER(PokeMiners)에서 갱신합니다.
한국어 이름과 로스터는 보존되고, 스탯만 새로고침됩니다.

```bash
npm run build-data             # 비교만 — 변경/신규/미매핑 리포트 출력
npm run build-data -- --write  # moves.json 갱신
npm run build-pokemon-index             # 비교만 — pvpoke 로스터 대비 추가/제거/변경 종 리포트
npm run build-pokemon-index -- --write  # public/data/pokemon-index.json + move-pokemon.json 갱신
npm run build-pokemon-index -- --local --write  # 다운로드 없이 한글명·스프라이트·기술 목록만 다시 반영
npm run build-rankings         # pvpoke 리그 랭킹(GL/UL/ML) -> public/data/rankings-*.json
npm run build-cpm              # PokeMiners 게임마스터 CPM 표 -> src/lib/cpm.ts
npm run check-data             # 스키마 + 인덱스 최신 여부 검증 (커밋된 데이터 전부)
```

스크립트는 TypeScript이고 빌드 단계 없이 `node scripts/<이름>.ts`로 실행됩니다(Node의 타입
스트리핑 — **Node 22.18 이상** 필요). 앱과 같은 타입(`MoveDataset`·`PokemonEntry`·`Rankings`)과
상수(`LEAGUES`·`CP_CAPS`·`POKEMON_TYPES`)를 `src/lib`에서 그대로 가져다 쓰므로, 데이터 형식이
바뀌면 생성하는 쪽과 읽는 쪽이 `npm run check` 한 번에 같이 걸립니다. 형식 검증은
`scripts/lib/validate.ts` 한 곳에 있고, 빌더는 쓰기 전에, `check-data`는 CI에서 같은 검증기를 씁니다.
Node 버전은 `package.json`의 `engines`와 `.nvmrc`에도 적혀 있습니다.

- 스탯(power·energy·turn·duration·damageWindow·buffs)을 GAME_MASTER에서 재생성
- `name`(한국어)·`nameEn`·로스터는 기존 `moves.json`에서 보존
- 변경된 스탯 / 소스에 새로 생긴 무브 / 매핑 안 된 무브를 리포트
- 신규 무브는 `scripts/data/move-names-ko.csv`([veekun](https://github.com/veekun/pokedex))에서 한글명을 찾으면 **자동 추가**, 못 찾으면(GO 전용 코스메틱 변형 등) 스킵·리포트. 참조 데이터는 `scripts/data/README.md`.

한계:

- 자기·상대를 **동시에** 버프하는 무브(예: `obstruct`)는 단일 타깃 스키마로 표현 불가 → 파이프라인이 기존 버프 값을 **보존**(덮어쓰지 않음). 표시는 한쪽만(현재 상대 방어 −1).
- `--source <path>`로 다운로드 없이 로컬 원천 파일을 쓸 수 있습니다(`build-data`·`build-cpm`은 GAME_MASTER, `build-pokemon-index`는 pvpoke gamemaster).

### 자동화

`.github/workflows/update-data.yml`이 매주 월요일(및 수동 실행 시) 원천 데이터를 새로
받아 → **검증** → **PR 생성/갱신** → **자동 머지**까지 수행합니다. 머지되면 기존 Vercel
연동이 프로덕션 배포를 트리거합니다.

1. 갱신: `build-data`(무브 스탯) · `build-cpm`(CPM 표) · `fetch-images`(누락 스프라이트, best-effort) ·
   `build-pokemon-index -- --write`(pvpoke 로스터 → 인덱스) · `build-rankings`(리그 랭킹)
2. 검증: `guard-data`(규모) · `check-data`(스키마) · `check`(타입) · `test` · `build` — **모두 통과해야 머지**
3. PR: `data/auto-refresh` 브랜치로 열고, 본문에 `scripts/data-change-summary.ts`가 만든
   **실제 변경 요약**(신규/제거 종, 그림자 적격 수, 기술셋 변경, 한글명 없는 종, 미매핑 무브, 랭킹 증감)을 기재
4. 머지: 검증 통과 시 squash 자동 머지. 브랜치 보호 등으로 막히면 경고만 남기고 PR을 열어 둠

수동 실행에서 `Auto-merge` 입력을 끄면 머지 없이 PR만 생성합니다.

**`guard-data`가 필요한 이유**: 사람이 머지하던 시절엔 눈이 최후 관문이었지만 자동 머지엔 없습니다.
`check-data`(스키마)·`check`·`test`·`build`는 데이터의 *양*을 보지 않아, 실측상 로스터 10%가
사라진 파일도 네 검사를 모두 통과합니다. `scripts/guard-data.ts`는 갱신 전(HEAD) 대비 포켓몬
인덱스·리그 랭킹 엔트리가 **5% 넘게 줄거나 비면 실패**시켜 배포를 막습니다(무브는 파이프라인이
로스터를 보존하므로 감소 자체를 실패로 봄). 의도된 대량 제거라면 수동 실행 입력 `max_drop`
(또는 `DATA_GUARD_MAX_DROP=0.2`)으로 한도를 올려 통과시킵니다.

`fetch-images`는 워크플로에서만 의미가 있습니다(로컬 클라우드 세션은 GitHub API가 막힘). 실패해도
갱신은 계속되고(`continue-on-error`), 받은 스프라이트는 `public/images/pokemon`으로 같은 PR에 포함됩니다.

> **검증을 워크플로 안에서 하는 이유**: `GITHUB_TOKEN`으로 만든 PR은 GitHub의 재귀 방지
> 정책 때문에 `ci.yml`을 **트리거하지 못하고** `action_required` 상태로 남습니다. 그래서
> 같은 검사를 이 잡에서 직접 돌리고, 그게 자동 머지의 안전 근거입니다.

> 저장소 Settings → Actions → General → Workflow permissions에서 **"Read and write
> permissions"** 와 **"Allow GitHub Actions to create and approve pull requests"** 를
> 켜야 PR 생성·머지가 됩니다.

#### 생성 데이터의 diff 가독성

`public/data/pokemon-index.json`·`move-pokemon.json`은 **레코드당 한 줄**로 씁니다
(`scripts/lib/json-lines.ts`). 유효한 JSON이면서(gzip 기준 +0.2% 미만) 한 종만 바뀌면
그 줄만 diff에 잡혀, 주간 갱신 PR을 실제로 리뷰할 수 있습니다. 예전처럼 통짜 한 줄이면
328KB 파일이 매번 전체 교체로 표시됐습니다.

`rankings-*.json`은 의도적으로 한 줄 유지 — pvpoke가 매주 거의 전 종의 점수·매치업을
재계산하므로(GL 기준 1,129종 중 점수 1,121개 변경) 레코드별로 쪼개도 리뷰가 불가능하고
주당 1천여 줄의 노이즈만 늘어납니다. 대신 PR 요약이 증감을 알려줍니다.

## 기술 ↔ 포켓몬

pvpoke gamemaster의 로스터를 받아 슬림 인덱스로 가공합니다
(`npm run build-pokemon-index -- --write` → `public/data/pokemon-index.json` + 역인덱스
`move-pokemon.json`, lazy-fetch). 원본 로스터(1.4MB)는 저장소에 두지 않고, 앱이 실제로 읽는
이 두 파일만 커밋합니다. 이를 통해:

- **무브 → 포켓몬**: 차트의 기술 칩/클러스터 → 그 기술을 쓰는 포켓몬 그리드(+ 기술 도감)
- **포켓몬 → 기술**: 포켓몬 검색·선택 → 그 포켓몬의 기술 칩을 차트에서 하이라이트(페이지 간 유지)
- **포켓몬 페이지·비교·팀 커버리지**: 종족값·타입·기술셋·그림자 적격을 소스로

한글명은 `scripts/data/species-i18n.csv`(PokeAPI 사본, 1025종) + `species-ko-extra.json`(그보다 새로운 종의
override)에서 옵니다. 갱신 방법은 `scripts/data/README.md` 참고.
인덱스는 발매된 비그림자 종만 담고, 실행할 때마다 이전 인덱스 대비 추가/제거/변경 종을 리포트합니다
(주간 자동화 포함). `--write` 없이는 비교만 합니다.

인덱스는 배포 빌드에서 다시 만들지 않으므로, 인덱스에 들어가는 것을 고쳤으면 인덱스도 같이 커밋해야 합니다:

- **한글명·스프라이트를 고쳤거나 `moves.json`에서 기술을 뺐을 때**: `npm run build-pokemon-index -- --local --write`.
  네트워크 없이 커밋된 로스터에 그 변경만 다시 반영합니다(pvpoke의 다른 변경이 섞이지 않음).
  빠뜨리면 `check-data`(CI)가 "stale name/sprite"로 막습니다.
- **`moves.json`에 기술을 추가했을 때**: `npm run build-pokemon-index -- --write`(pvpoke 다운로드).
  새 기술을 누가 배우는지는 pvpoke 로스터에만 있어서 오프라인으로는 알 수 없고, `check-data`도
  이 누락은 잡지 못합니다 — 빠뜨리면 다음 주간 갱신 때까지 그 기술의 "사용 포켓몬"이 비어 보입니다.

### 스프라이트 갱신

스프라이트는 PokeMiners [pogo_assets](https://github.com/PokeMiners/pogo_assets)에서 받습니다.
누락분(주로 신규 세대)은 아래로 보강하며, **로컬에서 실행**하세요(클라우드 세션에선
PokeMiners API/CDN이 막혀 있습니다):

```bash
npm run fetch-images           # 폴더 자동 탐색 → raw에서 누락분만 다운로드 (클론 불필요)
npm run fetch-images -- --dry  # 다운로드 없이 탐색/대상 미리보기
GH_TOKEN=<token> npm run fetch-images   # rate limit 시 (60 → 5000/hr)
npm run build-pokemon-index -- --local --write   # 받은 뒤 인덱스에 반영 (보유/누락 수 리포트)
```

오프라인(클론 보유 시): `npm run build-images -- <pogo_assets 스프라이트 폴더>`.
규칙: `pm{dex}.icon.png` → `{dex}.png`, 폼은 `{dex}_{form}.png`, mega·연도 코스튬 제외
(공유 로직 `scripts/lib/pokeminers-sprites.ts`). 없는 스프라이트는 UI에서 타입색+도감번호 폴백.
