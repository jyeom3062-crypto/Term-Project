export const MAX_CANDIDATES = 5;

// subscribePosts가 전달한 최신순을 유지한다.
export function recentCandidateIds(posts) {
    return posts.filter(post => !post.pending)
        .slice(0, MAX_CANDIDATES)
        .map(post => post.id);
}

export function validCandidateIds(ids, optionCount) {
    return Array.isArray(ids)
        && ids.length >= 2 && ids.length <= MAX_CANDIDATES && ids.length === optionCount
        && new Set(ids).size === ids.length
        && ids.every(id => typeof id === 'string' && /^[A-Za-z0-9]{20}$/.test(id));
}

export function candidateLabel(title) {
    return title.trim().slice(0, 80).replace(/[\uD800-\uDBFF]$/, '').trimEnd();
}
