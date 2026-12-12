import { amountInput } from './expenses.mjs';

export function orderedExpenses(rows, sortBy, direction, ids) {
    const rank = new Map(ids.map((id, index) => [id, index]));
    const sign = direction === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
        const date = a.date.localeCompare(b.date);
        if (sortBy === 'date') return sign * date;
        if (sortBy === 'manual') {
            // Newly added rows follow the saved entries.
            const delta = (rank.get(a.id) ?? ids.length) - (rank.get(b.id) ?? ids.length);
            if (delta) return delta;
        }
        const amount = Number(amountInput(a)) - Number(amountInput(b));
        return (sortBy === 'manual' ? -1 : sign) * amount || -date;
    });
}

export function moveExpense(rows, visible, from, to) {
    const ids = visible.map(row => row.id);
    const source = ids.indexOf(from);
    const target = ids.indexOf(to);
    if (source < 0 || target < 0 || source === target) return null;
    ids.splice(target, 0, ids.splice(source, 1)[0]);
    const slots = new Set(ids);
    let index = 0;
    return rows.map(row => slots.has(row.id) ? ids[index++] : row.id);
}
