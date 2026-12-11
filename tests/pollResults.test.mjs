import test from 'node:test';
import assert from 'node:assert/strict';
import { countChoices, leadingChoices } from '../src/utils/pollResults.mjs';

const options = ['라멘', '초밥', '카레'];

test('투표 전에는 모든 선택지가 0표다', () => {
    assert.deepEqual(countChoices(options, []), [0, 0, 0]);
});

test('각 표를 해당 선택지에 한 번씩 집계한다', () => {
    const votes = [{ choice: 2 }, { choice: 0 }, { choice: 2 }];
    assert.deepEqual(countChoices(options, votes), [1, 0, 2]);
});

test('선택이 변경된 최신 목록에는 이전 표가 남지 않는다', () => {
    const before = [{ id: 'A', choice: 0 }, { id: 'B', choice: 0 }];
    const after = [{ id: 'A', choice: 1 }, before[1]];
    assert.deepEqual(countChoices(options, before), [2, 0, 0]);
    assert.deepEqual(countChoices(options, after), [1, 1, 0]);
});

test('범위를 벗어나거나 정수가 아닌 선택은 집계하지 않는다', () => {
    const votes = [-1, 3, 0.5, '1', null, 1].map(choice => ({ choice }));
    assert.deepEqual(countChoices(options, votes), [0, 1, 0]);
});

test('마감 결과에서 단독 1위, 공동 1위, 무투표를 구분한다', () => {
    assert.deepEqual(leadingChoices([0, 2, 1]), [1]);
    assert.deepEqual(leadingChoices([2, 1, 2]), [0, 2]);
    assert.deepEqual(leadingChoices([0, 0]), []);
});
