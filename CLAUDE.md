# Claude 작업 규칙

이 저장소에서 작업할 때 항상 따르는 규칙입니다.

## 팀과 소통
- 2인 개발팀. 유저 = 기획·그래픽, Claude = 기획 보조·프로그래밍.
- 유저에게 프로그래밍 설명은 하지 않는다.
- 필요한 것이 있으면 무엇이 필요한지만, 유저 결정이 필요하면 무엇을 정해야 하는지만 짧게 말한다.
- 동료 사이. 말투는 편하게 반말, 예의 차릴 필요 없음. 한국어로만 통하면 된다.

## PR과 머지
- 작업을 마치면 **PR은 무조건 만든다.** 커밋·푸시만 하고 끝내지 않는다.
- **머지는 유저가 직접 한다.** Claude는 PR을 머지하지 않는다.

## 반자동 제작 흐름
유저는 기획만 전달한다. 나머지는 아래 순서로 한다.
1. 기획 정리, 필요한 에셋 목록
2. 맵 배경·캐릭터(포트레이트·몬스터) 그림은 직접 뽑는다: `node tools/art/gen.mjs <bg|portrait|monster> <assets/…png> "<설명>"`
   - 지정 프롬프트는 `tools/art/prompts.json` (유저가 바꾸라고 할 때만 고침). 설명에는 무엇을 그릴지만 쓴다.
   - 뽑은 그림은 꼭 열어서 확인. 배경 땅 줄이 어긋나면 `--raw <원본> --ground <y> --force` 로 맞춘다.
   - 유저가 올린 그림은 덮어쓰지 않는다. 다시 뽑기는 그림 하나당 2번까지.
   - 플레이어 파츠·스프라이트 시트·아이콘은 뽑지 않는다 (유저 작업).
3. 구현
4. 화면이 바뀌면 `qa` 서브에이전트로 확인 1회 (문제가 나와 고쳤으면 고친 곳만 다시 확인)
5. 커밋한 뒤 코덱스 리뷰 1회: `node tools/codex-review.mjs <임의로_정한_것.md>` (임시 폴더에 작성). 글자·수치만 고친 작업이면 생략하고 생략했다고 알림
6. 리뷰에서 맞는 지적만 반영 → PR
7. 보고는 합본 하나로 짧게: 결과(+새 그림) · 임의로 정한 것 · 코덱스 의견과 반영 여부 · 남은 것

## 작업 시작 전: 유저가 올린 그림 합치기
- 유저는 그림(에셋)을 `main`이나 열려 있는 작업 브랜치에 바로 올린다 (별도 그림 브랜치 없음).
- 작업을 시작하기 전에 `git fetch` 후 `origin/main`의 최신 내용으로 작업 브랜치를 만들고, 유저가 마지막으로 올린 커밋이 아직 main에 없는 브랜치가 있으면(`git log origin/main..origin/<브랜치>`) 그 그림도 같이 가져온다.
- 그래야 그림과 그 그림을 쓰는 코드가 한 PR에 같이 들어간다.
- 다 머지된 작업 브랜치는 지운다. 안에 main에 없는 유저 그림이 있으면 지우기 전에 먼저 main에 넣는다.

## PR 전에 확인
- 타입 체크(`npx tsc --noEmit -p .`)와 빌드(`npm run build`)를 통과시킨다.
- 화면이 바뀌는 작업은 브라우저로 게임을 띄워 스크린샷으로 직접 확인한다.
- 확인한 내용은 PR 설명에 적는다.

## 임의로 정한 것은 꼭 알리기
- 유저가 시키지 않은 게임 동작이나 수치를 Claude가 정했으면, PR 설명과 답변에 따로 적어서 알린다.
  - 예: "앉아 있는 동안은 이동을 멈추게 함"

## 인게임 글자
- 게임 화면에 안내 문구나 설명을 **임의로 추가하지 않는다.** 유저가 넣으라고 한 글자만 넣는다.
- "~요" 같은 친절한 설명체로 쓰지 않는다.

## 기획서 같이 고치기
- 게임 규칙이나 수치를 바꾸면 `document/기획서_v0.1.md`의 해당 부분도 같은 PR에서 고친다.
- 새 기능이나 눈에 띄는 변경은 `document/업데이트노트.md` 맨 위(그날 날짜)에 한두 줄 추가한다.

## 코드 구조
- `shared/`(게임 로직·데이터)에는 Phaser나 화면(DOM) 코드를 넣지 않는다. 나중에 서버에서도 그대로 쓰기 위해서다 (기획서 12장).
- 게임 수치는 코드에 직접 쓰지 않고 `shared/data/` 파일에 둔다.

## 에셋 규격
- 플레이어 파츠는 **96×96 칸**, 모든 파츠·모션이 같은 칸 크기와 같은 프레임 순서를 쓴다.
- 발 기준점은 Pixelorama의 `dot` 레이어 위치(지금은 49, 95 픽셀)다. 그림은 오른쪽을 보고 그리고, 왼쪽은 코드로 뒤집는다.
- 레이어 순서(아래 → 위): 뒷머리 → 기본 몸(뒷팔 포함) → 뒷장갑 → 신발·하의 → 상의 몸통(뒷소매 포함) → 얼굴 → 앞머리 → 모자 → 무기 → 앞팔 → 앞소매 → 앞장갑
- 무기는 96×96 별도 파일이고, 같은 종류 무기는 손잡이 위치가 같다.
- 파츠 그림은 **파츠마다 한 장, 모션은 줄** (모든 파츠가 같은 칸 배치, 한 줄 6칸). 줄 순서: 1 기본(대기·걷기1·걷기2·공중·앉기·쓰러짐) · 2 검 공격 · 3 지팡이 공격 · 4 활 공격. 모션이 늘면 아래에 줄 추가
- 에셋 파일 이름은 영문으로 한다.
- **아이템 아이콘**: 16×16·32×32·64×64 PNG 어느 쪽이든 칸·바닥 크기에 맞춰 자동 확대·축소 (권장 32×32), `assets/img/icon/` 아래 부위·종류별 폴더 (`assets/img/icon/README.md`). 하위 폴더 어디든 자동으로 읽힘
- **UI 색**: 양피지 #F3DEBA · 진한 갈색 #675D50 · 라떼 #A9907E · 빈티지 민트 #ABC4AA (`style.css` 맨 위 `--c-…`, 기획서 7장). 새 창도 이 색으로
- **배경 그림**: 16:9 한 화면 = **1920 × 1080** (더 선명하게는 2560 × 1440). 캐릭터 발이 닿는 땅 줄(바닥 타일 윗면)은 **위에서 819px**(1440 높이면 1092px, 전체의 약 76%)
  - 땅 줄 아래(819~1080)는 HP·MP 바와 스킬 칸이 덮는 자리: 바닥이 이어지는 그림이나 어두운 색만, 중요한 것은 넣지 않는다
  - 왼쪽 위(메뉴 버튼)·오른쪽 위(맵 이름·시간·골드)·왼쪽 가운데(퀘스트 칸)는 UI 에 가려진다
  - 옆으로 걷는 맵은 높이 1080·땅 줄 819 그대로 가로만 화면 수만큼 늘린다 (1.5화면 2880, 2화면 3840). 포탈·NPC 자리는 x 좌표로 알려 준다
  - 21:9 같은 아주 넓은 화면까지 채우려면 가로 2520 (1080 높이 기준)
- **이펙트(VFX)**: 가로 한 줄 프레임 PNG(투명), 오른쪽 보고 그림. 레이어를 나눠 주면 레이어마다 색 입히기·앞뒤·시작 시간을 따로 줄 수 있음. 등록은 `client/src/scenes/vfx.ts` (칸 크기·프레임 수·초당 프레임·배율), 재생은 스킬 코드의 `{ kind: 'anim' }` 이펙트
- **빌드 때 큰 그림 자동 WebP** (`build/webpBig.ts`, 1MB 이상 PNG만, 화질 90): 그림은 평소처럼 PNG 로 `assets/` 에 올리면 됨. 원본은 안 바뀌고 `npm run build` 결과물(dist)에서만 WebP 로 바뀜. 스프라이트 시트·아이콘은 1MB 가 안 돼서 PNG 그대로 (칸 경계 번짐 방지)
- 에셋을 언제 받고 언제 내리는지는 기획서 12장 "에셋 불러오기 규칙"
- 필요한 에셋 목록·앞으로의 계획: `document/계획_에셋.md` (예전 에셋 문서 https://claude.ai/artifact/UrZcbzySJf7zuUTYi67cYX 는 여기로 옮김)

## 지금 진행 상황 (새 세션은 여기부터 확인)
- 마지막 갱신: 2026-12-01 (메인스토리 1장 Q11~Q17·엔딩까지 완료, 치장 칸)
- 직업 3종(검사·마법사·궁수), 캐릭터 생성 화면, 인벤토리(I)·장비창(U, 따로 떠 있는 창, 끌어서 장착·바닥에 버리기, Looks 치장 탭 칸만, `shared/data/items.ts` · `shared/rules/inventory.ts`), 슬라임 점액 드롭, 테스트 장비 9칸, 공격력·방어력(장비로만), 장비 부가효과·강화(+15)·수리·[대 장장이](`shared/data/gear.ts` · `shared/rules/gear.ts`), 슬라임 갑옷·반지 드롭, 대화 NPC 양식(`shared/data/npcs.ts`, 상황별 대사·효과), 이야기 퀘스트(`shared/data/quests.ts`, 처치·모으기·말 걸기·가 보기), 컷신(`shared/data/cutscenes.ts`), 길 안내 화살표, 머리 위 말풍선(`say` 이벤트), 모바일 가로+전체화면 안내, 미니 챕터 "마법공학의 유산" 골렘 보스전·후일담·교수님 보고까지(13번, 대사 임시, 마법사는 !·? 혼잣말 + 동급생 검사 흐름), 보스 메뉴, 보스 HP 바(여러 겹)·골렘 노멀 패턴(대지 붕괴·천장 잔해)·하드 변형(즉사·잔해 기절), 장비 등급 5단계(테스트 무기만), 정예몹(신속·강철·분노), 콤보(최대 500·경험치 보너스), 던전 잊힌 공방(방 3개·웨이브·고대 수호기계), 퀘스트 창(진행 중·수락 대기·완료, 핀), 스킬 창(K, 스킬 트리 8칸·SP·스킬 키 등록), 힌트 스킬 6개·패시브 6개(`document/스킬트리_v0.1.md`, 수치 임시), 캐릭터 선택 화면(슬롯 3개, `shared/data/account.ts`), 마법 학교 시간대 배경 + 학교 안 맵(홀·복도·강의실 3개, 교수님은 내 학과 강의실), 훈련장(허수아비 DPS), 장비 비교, 매점 팔기(`sellPrice`, 50%), 게임 화면 자리·NPC 창 화면 비례(`client/src/ui/stage.ts`, 배경 그림 없는 맵은 맵 밖 검정), 자동 테스트(`npm test`)·스킬 딜량 측정(`npm run dps`), 포션 5단계(`POTION_TIERS`), 로딩 화면(`client/src/ui/Loading.ts`), 모바일 HUD 창 크기 맞춤(CSS `html.mobile`), 대화창 왼쪽 포트레이트 자리(`assets/img/portrait/`), 검사·궁수 스킬 이펙트 그림(`client/src/scenes/vfx.ts`), 퀘스트 말풍선 !·?, 퀘스트 라인 "영주님의 생일잔치"(마을·꿀 슬라임·고철·초대장·악보·폭죽, bd1~bd4·bd_fw, 영지 가도·들짐승, 줍는 물건 `pickups`), 떠돌이 상인 주화 상점(`COIN_SHOP`)·아이템 드롭률 능력치, 퀘스트 창 챕터 묶음(`QUEST_CHAPTERS`), 맵별 배경 음악(`MAP_BGM`, `client/src/audio/bgm.ts`), 설정 창(`client/src/settings.ts`), 미니맵(`client/src/hud/Minimap.ts`), 일일 퀘스트(교수님, `daily`), 창고(개인·공용, 창고지기), 몬스터 도감·업적·칭호(`shared/data/achievements.ts`, 떠 있는 창 틀 `client/src/ui/PanelWindow.ts`), 대장장이 제작 대기열·주괴(`shared/data/craft.ts`, 강화·수리에 주괴 필요), 개인 공방 + 제작 창 연금술(J, `shared/data/alchemy.ts` · `client/src/ui/CraftWindow.ts`), 세트 효과(`shared/data/sets.ts`, 슬라임·마법 골렘 세트), 골렘 장비 드롭, 전직 퀘스트 뼈대(`shared/data/advance.ts`, 갈래 = 플래그 `adv_line`, 전직 스킬 없음), 대장장이 포트레이트, 대장장이의 딸 [대 장부](대화만, `smith_daughter`), 직업별 장비(`cls`)·처음 무기(`START_WEAPON`)·주먹질(무기 없으면 Z, `shared/sim/skills/punch.ts`, Z 고정, 다른 스킬 잠김), 채집(도구 탭·낫·곡괭이·내구도, Z = 채집, `shared/data/gather.ts`, 임시 맵 `gather_test`·세발토끼 채집가 `NPC_SHOPS`), 얼굴·눈동자 색(`shared/data/looks.ts`, 저장 `face`·`eyeColor`, 마을 성형사 NPC `surgeon` → `client/src/ui/BeautyWindow.ts`)·공지 창(🔔, `client/public/notices.json`, 도감·업적은 Esc 메뉴), 부스탯 7종(Lv 10~, `shared/data/substats.ts` · `shared/rules/substats.ts`, 캐릭터 창 STATUS 는 아래로, 유저 기획 `document/능력치_부스탯_1차전직_v0.1.md`, 전직 전용 스펙업은 아직), 탈것(레이싱 걸 `racing_girl` → 낡은 수레, Esc 메뉴 [탈 것] 창 `client/src/ui/MountWindow.ts`·V 키, `shared/data/mounts.ts`, 수레 임시 그림 `client/src/ui/mountArt.ts`), 서브퀘스트 「꿀벌 파업」(들꽃 양봉장 `bee_farm`, `bee1`·`bee2`, 양봉업자 `beekeeper`, 성실한 꿀벌 = 가끔 나오는 몬스터 `Spawn.rare`·채집 몬스터 `gather`), 전직 뒤 노력형 스펙업 뼈대(`shared/data/growth.ts` · `shared/rules/growth.ts` · `client/src/ui/GrowthWindow.ts`, 저장 `growth`, Esc 메뉴 [성장])까지 main에 있음
- 튜토리얼 「입학식」(tu1~tu7, 유저 시나리오 `document/scenario/`, 새 캐릭터는 학교 홀 시작·맵 `enterScene` 컷신, 대사 화자 `cls:<직업>` = 나 또는 동급생 `CLASSMATE`, 대화 그림 줄마다 바뀜·스탠딩 `assets/img/standing/`, 강당·훈련동 복도·훈련실·합동 훈련실, 같이 싸우는 동급생 `shared/data/allies.ts`, 훈련 인형), **최대 레벨 20**(`MAX_LEVEL`·`EXP_TABLE`, 레벨 구간 튜토 1~3·사냥 3~5·유산 5~7·생일 7~9·1장 상부 9~12·중부 12~16·하부 16~20 → `npm run curve` / `document/레벨곡선.md`, 몬스터 `level`·레벨 차이 경험치 감소)
- 레벨 실제 플레이 (2026-12-01): 1장 상부 Q10 끝 실제 Lv 13·약 50분 (계산 12.3, 실제가 0.7 높음). 레벨은 그대로 두기로 함 → **중부는 시작 Lv 13 기준, 곡선 목표는 계산값 ≈ 실제 − 0.7** (기획서 6장)
- **메인스토리 1장 「까마귀의 둥지」** (유저 시나리오 `document/scenario/메인스토리 1장 전반부 퀘스트 & 텍스트 통합본 v1.md`, 생일 준비 S1~S5 는 우리 bd 가 진짜): 습격 컷신(`c1_raid`, bd1~bd4 끝 → 마을) · Q1~Q5(`c1q1`~`c1q5`, 녹스 소매치기 컷신 `c1_nox`, 가도 도난품 줍기 혼잣말 `pickups[].say`, 안개 늪지대 `swamp` · 광산 뒷갱도 초입 `mine_entry` · 중층 `mine_mid` · 제련소 `refinery`(장면 맵), 리암 맵 이동, 레버 `prop: 'lever'`), Q6~Q10 (`c1q6`~`c1q10`: 광부 `MINERS`, 무색 원석 `collect` 의 `keep`, 마나폰 컷신 `spawn` 단계(발판 위 진짜 몬스터)·해킹당한 마나폰(몬스터 그림 NPC `look`, 발판 위 NPC `y`), 원격 통신 컷신 `go` 단계(다른 맵 비추고 돌아옴), 파말 보고, 기숙사 침대 `c1_night`), 몬스터 5종 임시 그림(`makeTempMobs3`), 대사 직업 분기 `{ line, cls }`·`{이름}`. 장면 대화는 `c1_scene` (플래그 토막 `chunk`)
- **1장 중후반부** (유저 시나리오 `document/scenario/메인스토리 1장 중후반부 초안.md`, 단계마다 PR): ✅ Q11~Q13 (녹스 거래·질문 선택지 `loop`, 아지트 외곽 입구·생활구역·뒷길 `hideout_*`, 치장 칸 `looks`·까마귀단 후드·유니폼 코드 임시 그림, 변장 벗으면 쫓겨남 맵 `dress`, 브람 야바위 `client/src/ui/ShellGame.ts`·컷신 `game`, 조달자 상점) ✅ Q14 코르버스(미완성) 스토리 보스 (`corvus_x`·`CORVUS_AI` 휘두르기·달려들기·칼날 부메랑 `World.blades`, 안쪽 창고 `hideout_store`, 녹스 동료 `allyNpcs`·`NPC_ALLY`, 베일·차원 균열 컷신 fx `rift`·`wave`) ✅ Q15 협곡·그레이븐 (`canyon`·`outpost`·`outpost_scene`, `canyon_crow`, `graven`·`GRAVEN_AI` 급강하·깃털 `World.feathers`·바람 `World.gust`·쪼기, 보스 메뉴 등록) ✅ Q16 수문 관리소 던전 (`sluice1`·`sluice2`·`reservoir`·`reservoir_scene`, `crow_elite`, 「(진) 코르버스」 `true_corvus`·`TRUE_CORVUS` 2페이즈: 3연타·마기 기둥 `World.pillars`·끌어당기기·양방향 부메랑·전설행동 파동 `World.shockwaves`, 협력 경비대 일제 사격·브람 전선 끊기, 보스 메뉴, **하드 2페이즈 리메이크 `CORVUS_HARD`**: 마기 파도 벽 `World.magiWalls`·결계 즉사 `magi_seal`·`World.barrier`·`crowStorm`·마기 까마귀 `magi_crow`·정화 구슬 `cleanseOrbs`, 난이도 하드(열화판) `hard_lite`, 이지·노멀은 아직 예전 그대로) ✅ Q17·엔딩 (`c1q17`·`c1q17b`, 학교 홀 → 같은 컷신에서 밤 잔치 `c1_hall`·tint `night`·fx `firework`, 협력자 증표 `ross_badge`, 빈 아지트 `hideout_empty`, 피퍼 = 마을 폭죽 장인 이름 그대로). **1장 끝 = Lv 20.** 남은 것: 1장 클리어 해금(녹스 보호 관찰 대화, 모리의 도강 대작전 `c1_mori_sub`, 광산 정상화, 직업별 개인 스토리), 보스 노멀+ 추가 패턴, 그림 레벨: 중부 12~14, 하부 14~20 (2026-12-01 유저)
- 2026-12-01 추가: 포트레잇 레이싱 걸·브람·코르버스(흑화 전 `corvus` / 흑화 후 `corvus_dark`·`true_corvus_v` 화자) · 테스트용 기능 메뉴 건너뛰기(`shared/rules/devSkip.ts`: 생일 준비 시작까지 Lv 7 / 완료까지 Lv 9, 장비 4칸·중형 포션 20개씩, 스탯 자동 분배 안 함) · 일반 몬스터 체력·피해 하향(꿀 슬라임~까마귀단 정예, 보스 그대로) · 협곡 까마귀는 날지 않고 땅에서 조금 떠서 걷는 몹(`walker`, 그림 아래 빈 자리)
- 마법 골렘은 파츠 그림(`assets/img/sprites/enemies/02_boss_Golem/golem_*.png`, 192×192)을 코드로 움직임 (`client/src/scenes/golemRig.ts`, 예전 네모 그림은 `GOLEM_OLD_LOOK`)
- 플레이어 그림은 뼈대(bone) 임시. 검사 = 검, 마법사 = 지팡이(staff), 궁수 = 활 공격 그림. 검사만 피부색(#F5C8A5, 뼈대 회색을 바꿔 칠함 `client/src/scenes/skin.ts`)·얼굴(`faces/001_swordsman`, 얼굴 `swordsman_face` + 눈동자 `swordsman_eyes` 레이어, 6칸 × 4줄 풀세트 → 모든 모션, 눈동자 색은 `eyeCanvas`)·앞머리(`hairs/001_swordsman`, 기본 줄만 → 공격 중엔 숨김). 마법사 얼굴(`faces/002_magician`, 얼굴 `magician_face`(흰자) + 눈동자 `magician_eyes`, 뼈대와 같은 6칸 × 4줄 풀세트 → 모든 모션). 검사 치장 상의·하의(`looks/upper`·`looks/legs`, 아이템 `lookArt` → `PlayerAvatar.ts` 의 `LOOK_ART`, 검사는 처음부터 낌 `START_LOOKS`, 앞소매 `swordsman_upper_sleeves.png` 는 아직 빈 그림). `PlayerAvatar.ts` 의 `LOOKS`: 그림에 없는 줄(모션)에서는 그 파츠만 숨김
- 뼈대 파츠는 파츠마다 png 한 장, 모션은 줄 (`bones/player_bone_walk_{body,head,front_arm}_true.png`, 가로 6칸 × 4줄: 기본 6 · 검 2 · 지팡이 2 · 활 3) → `PlayerAvatar.ts` 의 `PART_FILES` · `SHEETS`(모션 = 줄 번호). 예전 모션별 파일(`player_bone_walk_*.png` · `attack_*/`)은 코드에서 안 씀
- 튜토리얼 대사·연출은 시나리오 그대로, 그림 없는 것: 레온·카일라·펌블턴 경·바르크 포트레이트, 강당·훈련동·훈련실 배경, 훈련 인형, 연출 이펙트(코드 임시)
- 유저 작업 중: **미니 챕터 시나리오**(줄글로 받아서 npcs·quests·cutscenes 데이터로 옮김, 이야기 테스트 NPC·퀘스트·컷신은 그때 지움), **장비 아이콘**. 새 모션 그림이 올라오면 프레임별 동작을 확인하고 연결
- 기획 논의 기록은 기획서의 "💬 … 논의" 절들 (원소 반응, 원소 컨셉, 챕터 완성 컨텐츠). 결론 안 난 것은 정예몹·보스가 생긴 뒤 다시 정하기로 함
- 챕터 완성 추천 순서: 이야기 진행 ✅ → 퀘스트 종류 확장 ✅ → 정예몹·새 몬스터 ✅ → 던전·보스 ✅ (임시 던전 1개) → 아이템 드롭·장비 (드롭·가방만 ✅). 저장 구조는 정리 끝. 남은 것: 기본 스킬 보강(전직 전 트리 8칸 ✅, 수치 다듬기) → 전직 퀘스트(엘소드식 갈래, 진급 시험 대신), 던전 다듬기(그림·보상), 진짜 장비(등급·옵션·강화 ✅, 장비 종류·드롭 늘리기) (기획서 "챕터 완성 컨텐츠 논의")
