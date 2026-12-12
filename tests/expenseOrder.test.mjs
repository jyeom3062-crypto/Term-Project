import test from 'node:test';
import assert from 'node:assert/strict';
import { orderedExpenses, moveExpense } from '../src/utils/expenseOrder.mjs';

const rows = [
    { id: 'a', date: '2026-01-02', amount: 100, currency: 'KRW' },
    { id: 'b', date: '2026-01-03', amount: 500, currency: 'USD' },
    { id: 'c', date: '2026-01-01', amount: 30, currency: 'JPY' }
];
const order = (key, direction, ids = []) => orderedExpenses(rows, key, direction, ids).map(row => row.id);

test('금액은 통화별 소수 자릿수를 반영하고 양방향으로 정렬한다', () => {
    assert.deepEqual(order('amount', 'asc'), ['b', 'c', 'a']);
    assert.deepEqual(order('amount', 'desc'), ['a', 'c', 'b']);
});

test('날짜를 양방향으로 정렬한다', () => {
    assert.deepEqual(order('date', 'asc'), ['c', 'a', 'b']);
    assert.deepEqual(order('date', 'desc'), ['b', 'a', 'c']);
});

test('필터로 숨겨진 항목의 위치와 원본 목록을 유지한다', () => {
    assert.deepEqual(moveExpense(rows, [rows[0], rows[2]], 'a', 'c'), ['c', 'b', 'a']);
    assert.deepEqual(moveExpense(rows, rows, 'c', 'a'), ['c', 'a', 'b']);
    assert.equal(moveExpense(rows, rows, 'b', 'missing'), null);
    assert.deepEqual(rows.map(row => row.id), ['a', 'b', 'c']);
});

test('저장 순서에서 삭제된 항목을 건너뛰고 새 항목을 뒤에 붙인다', () => {
    assert.deepEqual(order('manual', 'asc', ['b', 'removed', 'c']), ['b', 'c', 'a']);
});
