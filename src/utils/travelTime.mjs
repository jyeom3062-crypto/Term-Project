export const DAY = 1440;
export const STEP = 10;

export function clock(minutes) {
    const hours = Math.floor(minutes / 60);
    return String(hours).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
}

export const timeOptions = Array.from({ length: DAY / STEP }, (_, i) => clock(i * STEP));

export function minutes(value) {
    const [hour, minute] = value.split(':').map(Number);
    return hour * 60 + minute;
}

export function validDate(value) {
    if (!/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/.test(value)) return false;
    const parsed = new Date(value + 'T00:00:00Z');
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function shiftDay(date, offset) {
    const day = new Date(date + 'T00:00:00Z');
    day.setUTCDate(day.getUTCDate() + offset);
    return day.toISOString().split('T')[0];
}

export function checkTimeRange(date, time, endTime) {
    if (!validDate(date)) throw new Error('올바른 날짜를 입력해 주세요.');
    if (!timeOptions.includes(time) || !timeOptions.includes(endTime)) {
        throw new Error('시작과 종료 시각을 10분 단위로 선택해 주세요.');
    }
    if (endTime === time) throw new Error('시작과 종료 시각을 다르게 선택해 주세요.');
    if (endTime < time && date === '9999-12-31') throw new Error('종료 날짜가 범위를 벗어납니다.');
}

export function timeLabel(row) {
    if (!row.endTime) return row.time + ' · 종료 미정';
    return row.time + ' – ' + (row.endTime < row.time ? '다음 날 ' : '') + row.endTime;
}

// 기존 일정은 저장된 시작 시각을 유지하고 표에서만 한 칸을 할당한다.
export function daySegments(row) {
    if (!validDate(row.date)) return [];
    const start = minutes(row.time);
    const end = row.endTime ? minutes(row.endTime) : start + STEP;
    if (end > start && end <= DAY) return [{ row, date: row.date, start, end }];
    const segments = [{ row, date: row.date, start, end: DAY }];
    const nextEnd = end % DAY;
    if (nextEnd > 0 && row.date !== '9999-12-31') {
        segments.push({ row, date: shiftDay(row.date, 1), start: 0, end: nextEnd });
    }
    return segments;
}

// 이어지는 겹침 구간끼리만 폭을 나누고, 끝 시각과 다음 시작이 같으면 같은 칸에 배치한다.
export function layoutDay(segments) {
    const sorted = [...segments].sort((a, b) => a.start - b.start || b.end - a.end);
    const blocks = [];
    const ends = [];
    let groupStart = 0;
    let groupEnd = 0;

    function finishGroup() {
        for (let i = groupStart; i < blocks.length; i++) blocks[i].columns = ends.length;
        groupStart = blocks.length;
        ends.length = 0;
    }

    for (const segment of sorted) {
        if (segment.start >= groupEnd) finishGroup();
        const available = ends.findIndex(end => end <= segment.start);
        const column = available < 0 ? ends.length : available;
        ends[column] = segment.end;
        groupEnd = Math.max(groupEnd, segment.end);
        blocks.push({ ...segment, column });
    }
    finishGroup();
    return blocks;
}

export function segmentsByDate(rows) {
    const days = new Map();
    for (const row of rows) {
        for (const segment of daySegments(row)) {
            if (!days.has(segment.date)) days.set(segment.date, []);
            days.get(segment.date).push(segment);
        }
    }
    return days;
}

export function travelSpan(days) {
    const dates = [...days.keys()].sort();
    if (!dates.length) return { first: '', count: 0 };
    const first = dates[0];
    const count = (Date.parse(dates.at(-1)) - Date.parse(first)) / 86400000 + 1;
    return { first, count };
}

// 여행 중 일정이 없는 날도 날짜 선택과 일차 계산에 포함한다.
export function tripDayIndex(span, date) {
    if (!span.count || !validDate(date)) return -1;
    const index = (Date.parse(date) - Date.parse(span.first)) / 86400000;
    return index >= 0 && index < span.count ? index : -1;
}

export function scheduleEnd(time, duration = STEP) {
    if (!timeOptions.includes(time)) return '';
    return clock((minutes(time) + duration) % DAY);
}

export function slotTimes(start) {
    // Keep the automatic end relative to the start until submission.
    return { time: clock(start), endTime: '' };
}
