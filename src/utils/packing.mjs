export const packingCategories = Object.freeze({
    clothes: '의류',
    hygiene: '개인 위생용품',
    medicine: '상비약',
    documents: '서류·귀중품',
    electronics: '전자기기',
    other: '기타'
});

export function packingFields(category, name) {
    if (!Object.hasOwn(packingCategories, category)) throw new Error('분류를 선택해 주세요.');
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 80) throw new Error('준비물 이름을 1~80자로 입력해 주세요.');
    return { category, name: trimmed };
}

export function packingGroups(items, uid) {
    const groups = new Map();
    for (const [key, label] of Object.entries(packingCategories)) {
        groups.set(key, { key, label, rows: [], count: 0 });
    }
    for (const item of items) {
        const group = groups.get(item.category) ?? groups.get('other');
        const packed = item.packedBy[uid] === true;
        group.rows.push({ ...item, packed });
        if (packed) group.count++;
    }
    return [...groups.values()].filter(group => group.rows.length);
}
