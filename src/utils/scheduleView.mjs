export function scheduleDates(rows) {
    return [...new Set(rows.map(row => row.date).filter(Boolean))].sort();
}

export function schedulesForDate(rows, date, compare) {
    const matching = date ? rows.filter(row => row.date === date) : [...rows];
    return matching.sort(compare);
}

export function mapSearchUrl(destination, place) {
    if (!place?.trim()) return '';
    const url = new URL('https://www.google.com/maps/search/');
    url.searchParams.set('api', '1');
    url.searchParams.set('query', [destination?.trim(), place.trim()].filter(Boolean).join(' '));
    return url.href;
}
