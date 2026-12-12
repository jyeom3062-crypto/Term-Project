# 여행 플래너

친구들과 겨울방학 일본 여행을 준비하며 Google Sheets에 일정을 함께 작성했습니다. 친구가 추천한 식당을 투표에 올리고, 결정한 장소를 일정표에 바로 넣을 수 있으면 좋겠다고 생각해 이 서비스를 만들었습니다.

**초급프로젝트 2분반 · 염지훈 · 개인 프로젝트**

[여행 플래너 열기 · JCloud](http://s.jedutools.io:22137/Term-Project/) · [GitHub Actions](https://github.com/jyeom3062-crypto/Term-Project/actions) · [접근 권한 규칙](firestore.rules)

## 두 계정으로 확인하는 방법

Firebase Authentication의 이메일과 비밀번호로 로그인합니다. 채점용 계정 정보는 LMS 제출란에서 확인하실 수 있습니다. 직접 회원가입해 새 여행 방을 만들어도 됩니다.

1. **방에 참가합니다.** 계정 A로 로그인해 ‘내 여행 방’에서 방을 만듭니다. ‘초대 코드 발급’을 누르고 코드 전체를 복사합니다. 별도의 시크릿 창에서 계정 B로 로그인한 뒤 ‘코드로 참가’에 붙여 넣습니다. 이미 두 계정이 같은 방에 있다면 해당 방에 입장합니다.
2. **일정을 공유합니다.** A에서 일정 제목과 날짜, 시작 시각을 입력합니다. 시작 시각을 10시로 설정하고 ‘+30분’ 한 번과 ‘+10분’ 두 번을 누르면 종료 시각은 10시 50분이 됩니다. 저장 후 B의 일정표에도 같은 일정이 나타나는지 확인합니다.
3. **동시 수정 상황을 확인합니다.** 두 창에서 같은 일정의 수정 창을 엽니다. A가 먼저 장소를 변경하고 저장한 뒤 B가 다른 장소를 저장해 봅니다. B에게 변경 안내가 표시되고 입력 내용은 수정 창에 남습니다. 다시 열면 A가 저장한 장소를 확인할 수 있습니다.
4. **후보를 일정으로 옮깁니다.** 게시글에 식당 후보 두 곳을 각각 등록하고 두 글을 선택해 투표를 만듭니다. 후보에 투표한 뒤 투표를 만든 사람이 마감하면 최다 득표 후보를 일정으로 확정할 수 있습니다. 동률일 때는 공동 1위 중 하나를 고릅니다.
5. **공금과 개인 지출을 비교합니다.** A에서 ‘공금’과 ‘내 지출’에 서로 다른 항목을 추가합니다. B에서는 공금이 공유되고 ‘내 지출’에는 B의 내역만 표시되는지 확인합니다.
6. **저장 상태를 확인합니다.** 새로고침한 뒤 로그아웃하고 다시 로그인합니다. 같은 방에서 등록한 일정과 지출을 다시 확인합니다.

## 주요 화면

| 화면 | 기능과 동작 |
| --- | --- |
| 일정표 · 시간표 | 날짜별 목록과 시간대별 배치를 제공합니다. 종료 시각을 생략하면 10분 일정으로 저장합니다. 시간표에서도 일정을 눌러 메모와 사진을 확인할 수 있습니다. |
| 교통·숙소 | 이동 구간과 출발·도착 시각, 숙소의 체크인·체크아웃 시각을 관리합니다. |
| 가계부 | 통화별 합계와 카테고리별 금액을 표시합니다. 기본값은 전체 카테고리, 금액 내림차순입니다. 손잡이를 끌거나 방향키로 바꾼 순서는 해당 브라우저에 저장합니다. |
| 게시글 · 투표 | 사진과 링크를 포함한 추천 글에 댓글을 남기고 최대 5개의 글로 투표를 만듭니다. 최근 투표 20개를 표시하며 계정당 한 표를 행사할 수 있습니다. |
| 준비물 · 메모 | 준비물 목록을 공유하고 각자의 체크 상태로 준비율을 계산합니다. 공유 메모는 제목 또는 내용으로 검색합니다. |

## 로컬 실행

Node.js 24와 npm을 사용합니다. 아래 명령은 저장소를 처음 내려받을 때 실행합니다.

```bash
git clone https://github.com/jyeom3062-crypto/Term-Project.git
cd Term-Project
npm ci
npm run dev
```

터미널에 표시된 주소에서 `/Term-Project/` 경로를 엽니다. 기본 포트에서는 [http://localhost:5173/Term-Project/](http://localhost:5173/Term-Project/)입니다. [Vite 설정](vite.config.mjs)의 기본 경로와 [Vue Router](src/router/index.js)의 해시 라우팅을 사용합니다.

**데이터 연결에 유의해 주세요.** 저장소의 [src/firebase.js](src/firebase.js)는 배포된 서비스와 같은 Firebase 프로젝트를 가리킵니다. 로컬에서도 실제 데이터에 변경 사항이 반영됩니다. 별도로 개발하거나 규칙을 변경할 때는 아래와 같이 독립된 프로젝트를 사용합니다.

### 독립된 Firebase 프로젝트 설정

1. Firebase 콘솔에서 프로젝트를 만들고 웹 앱을 등록합니다.
2. Authentication의 로그인 제공업체에서 이메일/비밀번호를 활성화합니다.
3. Cloud Firestore의 기본 데이터베이스 `(default)`를 생성합니다. 규칙 탭에 [firestore.rules](firestore.rules)의 내용을 적용하고 게시합니다.
4. 웹 앱 설정에서 받은 `firebaseConfig`를 로컬 [src/firebase.js](src/firebase.js)에 반영합니다. 현재 코드는 이 파일에서 설정을 직접 읽습니다. 서비스 계정 키나 사용자 비밀번호는 필요하지 않습니다.
5. 개발 서버를 다시 시작하고 회원가입 후 방을 생성합니다. 사진은 JPEG 데이터 URL로 Firestore 문서에 저장하므로 별도 Storage 버킷을 구성할 필요가 없습니다.

## 데이터 구조와 권한

Vue 3 화면에서 사용자 입력을 받고, 서비스 모듈에서 Firebase 인증 상태와 Firestore 요청을 처리합니다. [라우터](src/router/index.js)는 로그인 상태가 복원될 때까지 기다립니다. 데이터 접근 권한은 [Firestore Security Rules](firestore.rules)에서 요청마다 검사합니다.

아래 경로는 `rooms/{roomId}` 문서를 기준으로 합니다. 방 문서의 `ownerId`는 방장, `memberIds`는 참여자 UID 목록입니다.

| 상대 경로 | 데이터 및 권한 |
| --- | --- |
| 방 문서 | 참여자가 조회합니다. 유효한 초대 코드로 본인을 추가할 수 있습니다. 방 삭제 시 방장이 참여자 목록을 비우고 삭제 시각을 기록합니다. |
| `schedules/{id}` | 참여자가 일정을 등록·조회·수정·삭제합니다. 수정 시 버전을 비교해 오래된 편집 내용이 최신 일정을 덮어쓰는 것을 방지합니다. |
| `posts/{id}`, `posts/{id}/comments/{id}` | 참여자가 게시글과 댓글을 공유합니다. 게시글 수정과 삭제는 작성자에게 허용합니다. |
| `polls/{id}`, `polls/{id}/votes/{uid}` | 투표별로 사용자 UID를 투표 문서 ID로 사용합니다. 마감 전에는 본인의 선택을 변경할 수 있습니다. |
| `expenses/{id}` | 참여자가 공금을 조회하고 수정합니다. 삭제는 작성자 또는 방장에게 허용합니다. |
| `personal/{uid}/expenses/{id}` | 방 참여자이면서 경로의 UID와 로그인 UID가 일치해야 읽고 쓸 수 있습니다. |
| `bookings/{id}`, `packing/{id}`, `notes/{id}` | 방 단위로 예약, 준비물, 메모를 공유합니다. 작업별 권한은 각 컬렉션의 규칙에서 검사합니다. |

## 디자인 패턴과 적용 위치

| 패턴 | 적용 코드 | 해결한 문제 |
| --- | --- | --- |
| Singleton | [getPollStreams](src/realtime/pollStreams.mjs) | 한 앱 안에서 투표 구독 관리자를 한 번만 생성해 여러 화면이 공유합니다. |
| Observer | [PollStreams.subscribe](src/realtime/pollStreams.mjs) | 같은 계정과 방의 변경을 여러 구독자에게 전달하고 마지막 구독자가 떠나면 리스너를 해제합니다. |
| Strategy | [RoomSchedule](src/components/rooms/RoomSchedule.vue) · [정렬 함수](src/utils/scheduleOrder.mjs) | 사용자의 선택에 따라 여행 시각순과 최근 등록순 비교 함수를 교체합니다. |
| Adapter | [toRoomRecord](src/adapters/firestoreRecord.mjs) | Firestore 문서의 데이터, ID, 쓰기 대기 상태를 화면에서 사용할 객체로 변환합니다. |
| Command | [일정 명령](src/commands/scheduleCommands.mjs) | 일정 수정과 삭제에 필요한 인자를 각각의 객체에 담아 같은 실행 방식으로 처리합니다. |
| Decorator | [SingleFlightCommand](src/commands/SingleFlightCommand.mjs) · [ScheduleActions](src/components/rooms/ScheduleActions.vue) | 저장 중 다시 누르면 진행 중인 Promise를 반환해 중복 실행을 막습니다. |
| Factory Method | [RoomEditor.createCommand](src/commands/roomEditor.mjs) | 공통 제출 절차를 유지하면서 일정과 게시글 편집기가 각 작업에 맞는 명령을 생성합니다. |
| Facade | [joinRoomByCode](src/services/roomJoinFacade.mjs) · [설계 설명](docs/room-join-facade.md) | 인증 확인, 초대 코드 해석, 참여 요청을 하나의 호출로 묶습니다. |

## 테스트와 빌드

저장소 루트에서 실행합니다.

```bash
npm test
npm run build
npm run preview
```

- `npm test`는 Node.js 테스트 러너로 [tests](tests)의 정렬, 시간 계산, 투표 집계, 명령 실행, 구독 처리 등을 검사합니다. 실제 Firebase 로그인과 보안 규칙의 허용·거절은 별도로 확인합니다.
- `npm run build`는 정적 파일을 `dist/`에 생성합니다. `npm run preview`로 빌드 결과를 확인합니다. 기본 주소는 [http://localhost:4173/Term-Project/](http://localhost:4173/Term-Project/)입니다.
- GitHub Actions는 [main 대상 PR](.github/workflows/test-polls.yml)에서 테스트를 실행합니다. [main 푸시 워크플로](.github/workflows/deploy.yml)는 테스트와 빌드 후 GitHub Pages에 배포합니다.

## JCloud 배포

과제 제출용 JCloud에는 빌드 결과를 별도로 배포합니다. 로컬에서 미리보기 서버를 종료하고 아래 명령을 Bash에서 실행합니다.

```bash
npm test && npm run build && bash scripts/package-jcloud.sh
```

1. [패키징 스크립트](scripts/package-jcloud.sh)가 현재 커밋의 짧은 SHA를 붙인 `term-project-<SHA>.tar.gz` 파일을 만듭니다. 압축 파일 안에는 `Term-Project/index.html`과 정적 자산이 들어 있습니다.
2. 압축 파일을 JCloud 서버로 전송합니다. 웹 서버의 문서 루트 아래에 `Term-Project/index.html`이 위치하도록 압축을 풉니다. 경로가 두 번 중첩되지 않도록 확인합니다.
3. Python 3으로 아래 [접속 확인 스크립트](scripts/check-jcloud.py)를 실행합니다. 다른 서버에 배포했다면 주소를 변경합니다.

```bash
python3 scripts/check-jcloud.py http://s.jedutools.io:22137/Term-Project/
```

스크립트는 HTML과 JS·CSS 파일의 응답을 확인합니다. 배포 후 외부 브라우저에서 로그인, 일정 저장, 새로고침과 재로그인까지 확인합니다. Firestore 규칙을 수정했다면 Firebase 콘솔에도 별도로 게시해야 합니다.

## 사용 기술과 출처

- 프런트엔드에 Vue 3, Vue Router, PrimeVue, Tailwind CSS, Vite를 사용했습니다. 인증은 Firebase Authentication, 데이터 저장과 실시간 동기화는 Cloud Firestore로 구현했습니다.
- [Sakai Vue](https://github.com/primefaces/sakai-vue)의 기본 레이아웃과 테마를 활용했습니다. 여행 방, 일정표, 투표, 가계부 등의 화면과 처리 규칙, Firebase 연동 및 테스트를 프로젝트에 맞게 구현했습니다. 원본 라이선스는 [LICENSE.md](LICENSE.md)에 있습니다.
- 개발 과정에서 ChatGPT와 Codex를 코드 작성, 리팩터링, 오류 분석 및 테스트 작성에 활용했습니다. 동작은 단위 테스트와 빌드, 실제 브라우저에서의 계정별 사용을 통해 확인했습니다.
