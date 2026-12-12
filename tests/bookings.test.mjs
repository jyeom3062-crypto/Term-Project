import test from 'node:test';
import assert from 'node:assert/strict';
import { bookingFields, emptyBooking, sortedBookings, checkBookingVersion } from '../src/utils/bookings.mjs';

const trip = { ...emptyBooking('transport'), name: ' KTX ', startDate: '2026-12-31', startTime: '23:47',
    endDate: '2027-01-01', endTime: '00:13' };

test('교통편은 분 단위, 자정 이후 도착과 미정 시각을 허용한다', () => {
    assert.equal(bookingFields(trip).name, 'KTX');
    assert.equal(bookingFields({ ...trip, endTime: '' }).endTime, '');
    assert.throws(() => bookingFields({ ...trip, startTime: '24:00' }));
    assert.throws(() => bookingFields({ ...trip, endDate: '2026-12-30' }));
    assert.throws(() => bookingFields({ ...trip, endDate: '2027-02-29' }));
});

test('숙소는 이름만으로 등록 가능하고 같은 날 체크아웃 시각을 검사한다', () => {
    const stay = { ...emptyBooking('stay'), name: '서울 호텔' };
    assert.equal(bookingFields(stay).name, '서울 호텔');
    assert.throws(() => bookingFields({ ...stay, name: '  ' }));
    assert.throws(() => bookingFields({ ...trip, kind: 'stay', endDate: trip.startDate }));
});

test('일시가 미정인 예약은 뒤에 놓고 원본 순서를 유지한다', () => {
    const later = { ...trip, startTime: '' };
    const unknown = { ...trip, startDate: '' };
    const rows = [unknown, later, trip];
    assert.deepEqual(sortedBookings(rows), [trip, later, unknown]);
    assert.equal(rows[0], unknown);
});

test('저장 직전 변경되거나 삭제된 예약 정보는 덮어쓰지 않는다', () => {
    const row = { version: 1 };
    assert.doesNotThrow(() => checkBookingVersion(row, row));
    assert.throws(() => checkBookingVersion(row, { version: 2 }));
    assert.throws(() => checkBookingVersion(row, undefined));
});
