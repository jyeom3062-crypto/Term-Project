import test from 'node:test';
import assert from 'node:assert/strict';
import { toRoomRecord } from '../src/adapters/firestoreRecord.mjs';

function snapshot(id, fields, hasPendingWrites) {
    return { id, data: () => fields, metadata: { hasPendingWrites } };
}

test('일정 필드와 문서 ID를 보존하고 서버 저장 완료를 표시한다', () => {
    const fields = Object.freeze({ title: '숙소 체크인', date: '2027-02-12', time: '15:00' });
    assert.deepEqual(toRoomRecord(snapshot('s1', fields, false)), {
        ...fields, id: 's1', pending: false
    });
});

test('저장 대기 중인 게시글은 본문과 아직 비어 있는 생성 시각을 보존한다', () => {
    const fields = { title: '점심 후보', content: '라멘집', createdAt: null };
    assert.deepEqual(toRoomRecord(snapshot('p1', fields, true)), {
        ...fields, id: 'p1', pending: true
    });
});

test('저장된 필드와 충돌하면 실제 문서 ID와 SDK 저장 상태를 사용한다', () => {
    const fields = Object.freeze({ id: 'old', pending: true });
    assert.deepEqual(toRoomRecord(snapshot('actual', fields, false)), {
        id: 'actual', pending: false
    });
});
