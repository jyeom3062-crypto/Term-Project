import test from 'node:test';
import assert from 'node:assert/strict';
import { checkTimeRange, daySegments, timeOptions, timeLabel, layoutDay, segmentsByDate, travelSpan, tripDayIndex, slotTimes, scheduleEnd } from '../src/utils/travelTime.mjs';

test('24시간의 모든 10분 경계를 허용하고 잘못된 시각과 같은 시각은 거부한다', () => {
    assert.equal(timeOptions.length, 144);
    for (const time of timeOptions) checkTimeRange('2026-12-31', time, time === '00:00' ? '00:10' : '00:00');
    for (const time of ['09:05', '09:59', '24:00', '11:00', '']) {
        assert.throws(() => checkTimeRange('2026-12-31', time, '11:00'));
        assert.throws(() => checkTimeRange('2026-12-31', '11:00', time));
    }
    assert.throws(() => checkTimeRange('2026-02-29', '11:00', '12:00'));
});

test('연말 자정 경계를 두 날짜로 나누고 00:00 종료는 다음 날에 그리지 않는다', () => {
    const row = { date: '2026-12-31', time: '23:20', endTime: '01:10' };
    assert.deepEqual(daySegments(row), [
        { row, date: row.date, start: 1400, end: 1440 },
        { row, date: '2027-01-01', start: 0, end: 70 }
    ]);
    assert.equal(daySegments({ ...row, endTime: '00:00' }).length, 1);
    assert.equal(timeLabel(row), '23:20 – 다음 날 01:10');
});

test('종료 시각 없는 기존 일정의 시작 시각은 보존한다', () => {
    const row = { date: '2028-02-28', time: '23:55' };
    const segments = daySegments(row);
    assert.equal(segments[0].start, 1435);
    assert.equal(segments[1].date, '2028-02-29');
    assert.equal(row.endTime, undefined);
});

test('겹친 구간은 빈 열을 재사용하고 다음 독립 일정은 전체 폭을 차지한다', () => {
    const parts = layoutDay([
        { start: 540, end: 660 }, { start: 550, end: 570 },
        { start: 570, end: 590 }, { start: 660, end: 690 }
    ]);
    assert.deepEqual(parts.map(p => [p.column, p.columns]), [[0, 2], [1, 2], [1, 2], [0, 1]]);
});

test('여행 기간에 일정이 비어 있는 날과 마지막 일정의 다음 날을 포함한다', () => {
    const days = segmentsByDate([
        { date: '2026-12-23', time: '23:00', endTime: '01:00' },
        { date: '2026-12-20', time: '12:00', endTime: '13:00' }
    ]);
    assert.deepEqual(travelSpan(days), { first: '2026-12-20', count: 5 });
    assert.deepEqual(travelSpan(new Map()), { first: '', count: 0 });
});

test('늦은 밤 빈칸 클릭 시 기본 종료 시각을 다음 날로 계산한다', () => {
    const slot = slotTimes(1430);
    assert.deepEqual(slot, { time: '23:50', endTime: '' });
    assert.equal(scheduleEnd(slot.time), '00:00');
    assert.equal(scheduleEnd(slot.time, 30), '00:20');
    assert.equal(scheduleEnd(slot.time, 60), '00:50');
});

test('종료 시각 기본값과 빠른 선택은 시작 시각을 기준으로 계산한다', () => {
    assert.equal(scheduleEnd('09:00'), '09:10');
    assert.equal(scheduleEnd('09:00', 10), '09:10');
    assert.equal(scheduleEnd('09:00', 30), '09:30');
    assert.equal(scheduleEnd('09:00', 60), '10:00');
    assert.equal(scheduleEnd(''), '');
    assert.throws(() => checkTimeRange('2026-12-12', '', scheduleEnd('')));
});

test('하루 보기는 연도 경계와 일정 없는 날을 포함해 여행 시작일부터 계산한다', () => {
    const span = { first: '2026-12-31', count: 65 };
    assert.equal(tripDayIndex(span, '2026-12-31'), 0);
    assert.equal(tripDayIndex(span, '2027-01-01'), 1);
    assert.equal(tripDayIndex(span, '2027-03-01'), 60);
    for (const date of ['', '2026-12-30', '2027-02-29', '2027-03-06']) {
        assert.equal(tripDayIndex(span, date), -1);
    }
    assert.equal(tripDayIndex(travelSpan(new Map()), span.first), -1);
});

test('자정을 넘긴 일정의 다음 날 조각도 선택할 수 있다', () => {
    const days = segmentsByDate([{ date: '2028-02-28', time: '23:50', endTime: '00:30' }]);
    assert.equal(tripDayIndex(travelSpan(days), '2028-02-29'), 1);
    assert.equal(days.get('2028-02-29')[0].end, 30);
});
