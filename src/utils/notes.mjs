export function noteFields(title, body) {
    const label = title.trim();
    if (!label && !body.trim()) throw new Error('제목이나 내용을 입력해 주세요.');
    if (label.length > 120 || body.length > 50000) throw new Error('제목은 120자, 내용은 50,000자까지 입력할 수 있어요.');
    return { title: label, body };
}

export function noteTitle(note) {
    return note.title || note.body.trim().split(/\r?\n/, 1)[0].slice(0, 60) || '제목 없는 메모';
}

export function findNotes(notes, query) {
    const term = query.trim().toLowerCase();
    return notes.filter(note => note.title.toLowerCase().includes(term) || note.body.toLowerCase().includes(term));
}

export function checkVersion(original, current) {
    if (!current || original.version !== current.version) {
        throw new Error(current ? '다른 참여자가 먼저 수정했어요.' : '이미 삭제된 메모예요.');
    }
}
