export function validCandidateIds(ids, optionCount) {
    return Array.isArray(ids)
        && ids.length >= 2 && ids.length <= 5 && ids.length === optionCount
        && new Set(ids).size === ids.length
        && ids.every(id => typeof id === 'string' && /^[A-Za-z0-9]{20}$/.test(id));
}

export function candidateLabel(title) {
    return title.trim().slice(0, 80).replace(/[\uD800-\uDBFF]$/, '').trimEnd();
}
