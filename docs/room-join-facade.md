# 초대 코드로 방 참가 — Facade

방 참가 화면은 사용자가 붙여 넣은 코드로 참가를 요청하고, 성공하면 방 ID를 받아 안내 메시지를 고른다.
호출은 `await joinRoomByCode(code.value)` 한 줄이다.

| 역할 | 코드 |
| --- | --- |
| 화면 | [JoinRoomButton.vue](../src/components/rooms/JoinRoomButton.vue)의 submit |
| 퍼사드 | [roomJoinFacade.mjs](../src/services/roomJoinFacade.mjs)의 joinRoomByCode |
| 인증 및 Firestore 연결 | [roomService.js](../src/services/roomService.js)의 requireUser, updateDoc, arrayUnion |
| 서버 권한 판정 | [firestore.rules](../firestore.rules)의 canJoinWithInvite |

퍼사드는 현재 사용자를 확인한 뒤 코드에서 방 ID와 토큰을 분리한다. 방 ID의 대소문자는 유지하고 토큰만 대문자로 바꾼다.
이어서 UID와 토큰으로 참가 증명을 만들고 멤버 추가 쓰기가 끝나면 방 ID를 반환한다. 실패는 화면으로 전달한다.
이 경계 덕분에 화면은 Firestore 문서 경로나 멤버 배열의 갱신 방식에 의존하지 않는다.
대신 저장 필드나 증명 형식을 바꿀 때는 서비스와 서버 규칙을 함께 점검해야 한다.

단위 테스트는 로그인 조회와 쓰기 함수를 대체해 입력 정규화, 잘못된 입력, 미로그인, 저장 실패 경로를 확인한다.
실제 계정의 참가 허용·거부는 Firebase 권한 검증에서 별도로 확인한다.
