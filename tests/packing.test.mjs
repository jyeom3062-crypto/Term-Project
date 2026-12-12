import test from 'node:test';
import assert from 'node:assert/strict';
import { packingFields, packingGroups } from '../src/utils/packing.mjs';

test('준비물 이름의 공백을 정리하고 분류와 길이를 검사한다', () => {
    assert.deepEqual(packingFields('medicine', '  밴드  '), { category: 'medicine', name: '밴드' });
    assert.doesNotThrow(() => packingFields('other', '가'.repeat(80)));
    assert.throws(() => packingFields('other', '가'.repeat(81)));
    assert.throws(() => packingFields('clothes', '  '));
    assert.throws(() => packingFields('constructor', '여권'));
});

const items = [
    { category: 'hygiene', name: '칫솔', packedBy: { a: true, b: true } },
    { category: 'clothes', name: '양말', packedBy: { a: true } },
    { category: 'clothes', name: '모자', packedBy: {} }
];

test('항목이 있는 분류만 표시하고 분류 내 추가 순서를 유지한다', () => {
    assert.deepEqual(packingGroups([], 'a'), []);
    const groups = packingGroups(items, 'a');
    assert.deepEqual(groups.map(group => group.label), ['의류', '개인 위생용품']);
    assert.deepEqual(groups[0].rows.map(row => row.name), ['양말', '모자']);
});

test('같은 방에서도 계정별로 체크와 완료 수를 계산한다', () => {
    const a = packingGroups(items, 'a');
    const b = packingGroups(items, 'b');
    assert.deepEqual(a.map(group => group.count), [1, 1]);
    assert.deepEqual(b.map(group => group.count), [0, 1]);
    assert.equal(a[0].rows[0].packed, true);
    assert.equal(b[0].rows[0].packed, false);
    assert.equal(items[1].packed, undefined);
});
