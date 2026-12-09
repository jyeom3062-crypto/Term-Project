import test from 'node:test';
import assert from 'node:assert/strict';
import { byTravelTime, byNewest } from '../src/utils/scheduleOrder.mjs';

const trip = [
    { id: 'd', date: '2027-02-14', time: '08:00', createdAt: { seconds: 3, nanoseconds: 0 } },
    { id: 'b', date: '2027-02-12', time: '12:00', createdAt: { seconds: 2, nanoseconds: 1 } },
    { id: 'c', date: '2027-02-12', time: '08:00', createdAt: { seconds: 2, nanoseconds: 2 } },
    { id: 'a', date: '2027-02-12', time: '08:00', createdAt: { seconds: 2, nanoseconds: 2 } }
];

function ids(rows, strategy) {
    return [...rows].sort(strategy).map(row => row.id);
}

test('여행 순서는 날짜, 시간, 문서 ID 순으로 결정한다', () => {
    assert.deepEqual(ids(trip, byTravelTime), ['a', 'c', 'b', 'd']);
});

test('등록순은 초와 나노초까지 비교하고 동률이면 여행 순서를 따른다', () => {
    assert.deepEqual(ids(trip, byNewest), ['d', 'a', 'c', 'b']);
});

test('등록 시각이 없거나 미확정인 일정은 마지막에 여행 순서로 표시한다', () => {
    const rows = [
        { ...trip[1], createdAt: null }, trip[0], { ...trip[3], createdAt: undefined }
    ];
    assert.deepEqual(ids(rows, byNewest), ['d', 'a', 'b']);
});
