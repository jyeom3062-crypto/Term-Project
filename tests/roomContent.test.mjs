import test from 'node:test';
import assert from 'node:assert/strict';
import { isRoomPhoto, roomPhotos, validRoomPhotos, splitLinks } from '../src/utils/roomContent.mjs';

test('한글, 줄바꿈과 문장부호는 보존하고 URL만 연결한다', () => {
    const text = '추천 (https://example.com/a(b)?v=1&x=2).\nwww.example.org, http://example.net';
    const parts = splitLinks(text);
    assert.equal(parts.map(part => part.text).join(''), text);
    assert.deepEqual(parts.filter(part => part.href).map(part => part.href), [
        'https://example.com/a(b)?v=1&x=2', 'https://www.example.org/', 'http://example.net/'
    ]);
});

test('실행 코드, 자격 정보가 포함된 주소, 잘못된 URL은 일반 텍스트로 둔다', () => {
    const text = '<script>alert(1)</script> javascript:alert(1) data:text/html,ok https://name@host.test https://';
    assert.deepEqual(splitLinks(text), [{ text }]);
});

test('사진 형식과 크기 제한을 확인한다', () => {
    const prefix = 'data:image/jpeg;base64,/9j/';
    assert.ok(isRoomPhoto(prefix + '4AAQ'));
    assert.equal(isRoomPhoto(prefix + 'A'.repeat(180000)), false);
    assert.equal(isRoomPhoto('data:image/svg+xml;base64,PHN2Zz4='), false);
    assert.equal(isRoomPhoto('https://example.org/image.jpg'), false);
    assert.equal(isRoomPhoto(undefined), false);
});

test('기존 한 장짜리 첨부와 1~4장 목록을 표시한다', () => {
    const photo = 'data:image/jpeg;base64,/9j/4AAQ';
    assert.deepEqual(roomPhotos(photo), [photo]);
    assert.deepEqual(roomPhotos(undefined), []);
    for (let i = 1; i <= 4; i++) {
        const items = Array(i).fill(photo);
        assert.deepEqual(roomPhotos(items), items);
    }
});

test('빈 사진 목록, 5장 이상, 잘못된 항목은 허용하지 않는다', () => {
    const photo = 'data:image/jpeg;base64,/9j/4AAQ';
    for (const items of [[], Array(5).fill(photo), [photo, 'bad'], [[photo]], [photo, photo, photo, null]]) {
        assert.equal(validRoomPhotos(items), false);
        assert.deepEqual(roomPhotos(items), []);
    }
});
