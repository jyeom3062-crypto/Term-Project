import test from 'node:test';
import assert from 'node:assert/strict';
import { checkVersion, findNotes, noteFields, noteTitle } from '../src/utils/notes.mjs';

test('제목 없는 메모는 첫 줄을 표시하고 본문 공백과 줄바꿈을 보존한다', () => {
    const body = '\n  숙소 주소\n    2층\n';
    const note = noteFields(' ', body);
    assert.equal(noteTitle(note), '숙소 주소');
    assert.equal(note.body, body);
    assert.equal(noteTitle(noteFields('  항공편 ', '')), '항공편');
});

test('빈 메모와 길이 초과를 거부한다', () => {
    assert.throws(() => noteFields(' ', '\n '));
    assert.throws(() => noteFields('가'.repeat(121), ''));
    assert.throws(() => noteFields('', '가'.repeat(50001)));
    assert.doesNotThrow(() => noteFields('가'.repeat(120), '가'.repeat(50000)));
});

test('제목과 본문을 대소문자 구분 없이 검색하고 정렬 순서를 유지한다', () => {
    const rows = [noteFields('KTX', '서울'), noteFields('부산', 'ktx'), noteFields('', '숙소')];
    assert.deepEqual(findNotes(rows, ' Ktx '), rows.slice(0, 2));
    assert.deepEqual(findNotes(rows, ''), rows);
});

test('수정 또는 삭제된 원본에 덮어쓰지 않는다', () => {
    const original = { version: 2 };
    assert.doesNotThrow(() => checkVersion(original, { version: 2 }));
    assert.throws(() => checkVersion(original, { version: 3 }), /수정/);
    assert.throws(() => checkVersion(original, undefined), /삭제/);
});
