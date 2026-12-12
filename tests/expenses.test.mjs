import test from 'node:test';
import assert from 'node:assert/strict';
import { expenseFields, expenseTotals, amountInput, money, checkExpenseVersion } from '../src/utils/expenses.mjs';

const base = { category: 'food', date: '2026-12-12', currency: 'KRW', amount: '12,000', note: ' 저녁 ' };

test('원화 천 단위 구분과 비고 공백을 정리한다', () => {
    assert.deepEqual(expenseFields(base), { ...base, amount: 12000, note: '저녁' });
    assert.equal(money(12000, 'KRW'), '12,000 KRW');
});

test('잘못된 날짜, 금액, 통화, 분류는 저장하지 않는다', () => {
    for (const amount of ['0', '-1', '1e2', '1.1', '1,20', ' ', '9007199254740992']) {
        assert.throws(() => expenseFields({ ...base, amount }));
    }
    for (const fields of [{ currency: 'XXX' }, { category: 'constructor' }, { date: '2026-02-29' },
        { currency: 'USD', amount: '0.001' }, { currency: 'JPY', amount: '1.20' }]) {
        assert.throws(() => expenseFields({ ...base, ...fields }));
    }
});

test('통화와 분류를 구분하고 소수 금액 합산과 수정 입력을 정확하게 처리한다', () => {
    const usd = amount => expenseFields({ ...base, currency: 'USD', amount });
    const rows = [expenseFields(base), usd('0.10'), usd('0.20'), { ...usd('1.25'), category: 'stay' }];
    const [won, dollar] = expenseTotals(rows);
    assert.equal(won.total, BigInt(12000));
    assert.equal(money(dollar.total, dollar.currency), '1.55 USD');
    assert.equal(dollar.subtotals.food, BigInt(30));
    assert.equal(dollar.subtotals.stay, BigInt(125));
    assert.equal(amountInput(usd('0.01')), '0.01');
    assert.deepEqual(expenseTotals([]), []);
});

test('동시에 수정되거나 삭제된 내역은 덮어쓰지 않는다', () => {
    const row = { version: 1 };
    assert.doesNotThrow(() => checkExpenseVersion(row, row));
    assert.throws(() => checkExpenseVersion(row, { version: 2 }));
    assert.throws(() => checkExpenseVersion(row, undefined));
});
