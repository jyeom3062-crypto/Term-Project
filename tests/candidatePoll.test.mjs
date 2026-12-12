import test from 'node:test';
import assert from 'node:assert/strict';
import { candidateLabel, recentCandidateIds, validCandidateIds } from '../src/utils/candidatePoll.mjs';

const ids = Array.from({ length: 6 }, (_, i) => String(i).padStart(20, '0'));

test('저장 중인 글을 건너뛰고 최신순으로 다섯 개까지만 고른다', () => {
    const posts = ids.map(id => ({ id }));
    posts.splice(1, 0, { id: 'pending', pending: true });
    assert.deepEqual(recentCandidateIds(posts), ids.slice(0, 5));
});

test('다섯 개 미만이면 선택 가능한 글만 반환한다', () => {
    const posts = [{ id: ids[1] }, { id: ids[0] }];
    assert.deepEqual(recentCandidateIds(posts), [ids[1], ids[0]]);
    assert.deepEqual(recentCandidateIds([{ pending: true }]), []);
    assert.deepEqual(recentCandidateIds([]), []);
});

test('후보와 선택지가 2~5개로 일대일 대응한다', () => {
    for (const size of [1, 2, 5, 6]) {
        assert.equal(validCandidateIds(ids.slice(0, size), size), size === 2 || size === 5);
    }
    assert.equal(validCandidateIds(ids.slice(0, 3), 2), false);
});

test('중복 후보와 잘못된 문서 ID는 거부한다', () => {
    assert.equal(validCandidateIds([ids[0], ids[0]], 2), false);
    assert.equal(validCandidateIds([ids[0], 'invalid/path'], 2), false);
});

test('제목을 선택지 길이에 맞추고 이모지를 반으로 자르지 않는다', () => {
    assert.equal(candidateLabel('  점심 후보  '), '점심 후보');
    assert.equal(candidateLabel('가'.repeat(79) + '🍜'), '가'.repeat(79));
});
