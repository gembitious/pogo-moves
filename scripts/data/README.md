# 참조 데이터

파이프라인(`scripts/build-data.ts`, `scripts/build-pokemon-index.ts`)과 향후 기능이 쓰는 외부 출처 데이터입니다.

## veekun/pokedex

[veekun/pokedex](https://github.com/veekun/pokedex) `pokedex/data/csv/` (PokéAPI도 동일 데이터 사용).
veekun 원본은 1010종(8세대)에서 멈춰 있어, `species-i18n.csv`는 계속 갱신되는
[PokeAPI 사본](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv)(1025종)을 씁니다.

| 파일 | 원본 | 형식 / 용도 |
| --- | --- | --- |
| `move-names-ko.csv` | `move_names`(영/한 추출, 가공본) | `영문명,한글명` — 파이프라인이 신규 무브 한글명에 사용 |
| `moves-i18n.csv` | `move_names.csv` | `move_id, local_language_id, name` (다국어 무브명) — 향후 UI 다국어용 |
| `species-i18n.csv` | `pokemon_species_names.csv` (PokeAPI raw, 무가공) | `species_id, local_language_id, name, genus` (다국어 포켓몬명·분류) — 포켓몬 인덱스의 한글명 |

`local_language_id`: **3=한국어, 9=영어**, 1=일(가나)·4=중(번체)·5=프·6=독·7=스·8=이·11=일(한자)·12=중(간체).

## pvpoke

[pvpoke](https://github.com/pvpoke/pvpoke) gamemaster의 `pokemon[]`
(로스터·스탯·기술·진화·그림자). 저장소에 사본을 두지 않고 인덱스를 만들 때 직접 받습니다.
보존된 스프라이트 + `species-i18n.csv`(한글명)와 함께 "기술↔포켓몬" 기능의 토대입니다.
(무브 id가 대문자라 소문자화해서 씁니다.)

## 포켓몬 인덱스 (데이터 레이어)

`scripts/build-pokemon-index.ts --write`가 pvpoke gamemaster(네트워크, 또는 `--source <파일>`) +
`moves.json` + `species-i18n.csv`(+ `species-ko-extra.json` override) + 보유 스프라이트를 합쳐
클라이언트용 슬림 인덱스를 생성합니다 (커밋 대상, lazy-fetch용):

- `public/data/pokemon-index.json` — 발매·비그림자 전 종(한/영명·타입·스탯·기술셋·스프라이트)
- `public/data/move-pokemon.json` — 역인덱스 `무브 → 사용 포켓몬`

주간 갱신 PR 요약에 "⚠️ 한글명 없음"이 뜨면(GO에 CSV보다 새로운 종이 풀린 경우) 먼저 CSV를
PokeAPI 원본으로 다시 받습니다 — 무가공 사본이라 그대로 덮어쓰면 됩니다:

```bash
curl -sSL https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon_species_names.csv \
  -o scripts/data/species-i18n.csv && npm run build-pokemon-index -- --local --write
```

(raw.githubusercontent.com은 이 클라우드 환경에서도 접근 가능, pokeapi.co API는 403.)
PokeAPI에도 아직 없는 종만 `species-ko-extra.json`에 `{ "<dex>": "<한글명>" }`로 override —
현재는 비어 있습니다. 스프라이트 누락분은 UI에서 타입색 플레이스홀더 폴백(원하면 PokeMiners
pogo_assets로 보충).

## 스프라이트 보강

누락 스프라이트(주로 신규 세대)는 PokeMiners pogo_assets에서 받아옵니다:

- **네트워크 자동 (권장, 클론 불필요)**: `npm run fetch-images` — GitHub tree API로
  스프라이트 폴더를 자동 탐색해 raw에서 누락분만 내려받습니다. rate limit이 걸리면
  `GH_TOKEN=<token> npm run fetch-images`(60→5000/hr). `--dry`(탐색만)·`--all`(전체 재다운로드).
- **오프라인**: PokeMiners 클론 후 `node scripts/build-pokemon-images.ts <스프라이트폴더>`.

둘 다 `pm####.icon.png`→`{dex}.png`, `pm####.f{FORM}.icon.png`→`{dex}_{form}.png`로 저장
(공유 규칙 `scripts/lib/pokeminers-sprites.ts`, 메가·연도 코스튬 제외). 받은 뒤 반드시
`npm run build-pokemon-index -- --local --write`로 인덱스에 반영하세요(빠뜨리면 `check-data`가 막습니다).

> PokéAPI(이름·스프라이트)와 jsDelivr는 이 클라우드 환경에서 차단(403/allowlist)이라
> PokeMiners raw만 사용합니다.

## 주의

veekun·pvpoke는 메인시리즈/PvP 기준이라 GO 전용 변형(타입별 Hidden Power, 드라이브별 Techno Blast, `_plus`/`_blastoise` 코스메틱, Max 무브)은 빠질 수 있습니다 — 파이프라인이 스킵·리포트합니다.
