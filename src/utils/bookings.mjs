import { validDate } from './travelTime.mjs';

export function checkBookingVersion(original, current) {
    if (!current) throw new Error('이미 삭제된 정보예요.');
    if (current.version !== original.version) throw new Error('다른 참여자가 먼저 수정했어요. 최신 정보를 다시 열어 주세요.');
}

export function sortedBookings(rows) {
    return [...rows].sort((a, b) => {
        const start = row => (row.startDate || '9999-99-99') + (row.startTime || '99:99');
        return start(a).localeCompare(start(b));
    });
}

export const bookingTypes = {
    transport: { label: '교통', name: '교통수단·편명', start: '출발', end: '도착', icon: 'pi pi-car' },
    stay: { label: '숙소', name: '숙소명', start: '체크인', end: '체크아웃', icon: 'pi pi-home' }
};

export function emptyBooking(kind) {
    return { kind, name: '', origin: '', destination: '', address: '', startDate: '', startTime: '',
        endDate: '', endTime: '', reference: '', note: '' };
}

export function bookingFields(draft) {
    if (!Object.hasOwn(bookingTypes, draft.kind)) throw new Error('정보 종류를 확인해 주세요.');
    const data = emptyBooking(draft.kind);
    for (const key of Object.keys(data)) data[key] = draft[key].trim();
    if (!data.name) throw new Error('교통수단·편명 또는 숙소명을 입력해 주세요.');
    if (data.kind === 'stay') data.origin = data.destination = '';
    else data.address = '';
    for (const key of ['name', 'origin', 'destination', 'address', 'reference', 'note']) {
        const limit = key === 'note' ? 5000 : key === 'address' ? 300 : 120;
        if (data[key].length > limit) throw new Error('입력 길이를 확인해 주세요.');
    }
    for (const date of [data.startDate, data.endDate]) {
        if (date && !validDate(date)) throw new Error('날짜를 확인해 주세요.');
    }
    for (const time of [data.startTime, data.endTime]) {
        if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('시각을 확인해 주세요.');
    }
    if (data.startDate && data.endDate && data.endDate < data.startDate) {
        throw new Error('종료 날짜가 시작 날짜보다 빨라요.');
    }
    if (data.kind === 'stay' && data.startDate && data.startDate === data.endDate
        && data.startTime && data.endTime && data.endTime <= data.startTime) {
        throw new Error('체크아웃 시각은 체크인 이후로 선택해 주세요.');
    }
    return data;
}
