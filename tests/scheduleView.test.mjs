import test from 'node:test';
import assert from 'node:assert/strict';
import { scheduleDates, schedulesForDate, mapSearchUrl } from '../src/utils/scheduleView.mjs';
import { byTravelTime } from '../src/utils/scheduleOrder.mjs';

const rows = [
    { id: 'a', date: '2026-12-15', time: '14:00' },
    { id: 'b', date: '2026-12-14', time: '09:00' },
    { id: 'c', date: '2026-12-15', time: '08:00' }
];

test('날짜는 중복 없이 시간순으로 표시한다', () => {
    assert.deepEqual(scheduleDates(rows), ['2026-12-14', '2026-12-15']);
});

test('날짜 필터와 전체 보기는 원본 목록 순서를 보존한다', () => {
    assert.deepEqual(schedulesForDate(rows, rows[0].date, byTravelTime), [rows[2], rows[0]]);
    assert.deepEqual(schedulesForDate(rows, '', byTravelTime), [rows[1], rows[2], rows[0]]);
    assert.deepEqual(rows.map(row => row.id), ['a', 'b', 'c']);
});

test('지도 검색은 여행지와 장소를 하나의 검색어로 전달한다', () => {
    const url = new URL(mapSearchUrl(' 전주 ', '카페 A&B #2'));
    assert.equal(url.searchParams.get('query'), '전주 카페 A&B #2');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(mapSearchUrl('전주', '   '), '');
});
