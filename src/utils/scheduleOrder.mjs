export function byTravelTime(a, b) {
    return a.date.localeCompare(b.date)
        || a.time.localeCompare(b.time)
        || a.id.localeCompare(b.id);
}

export function byNewest(a, b) {
    const left = a.createdAt;
    const right = b.createdAt;

    // 등록 시각이 확정되지 않은 일정은 확정된 일정 다음에 표시한다.
    if (!left && !right) return byTravelTime(a, b);
    if (!left) return 1;
    if (!right) return -1;

    return right.seconds - left.seconds
        || right.nanoseconds - left.nanoseconds
        || byTravelTime(a, b);
}
