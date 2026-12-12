import { validDate } from './travelTime.mjs';

export const categories = Object.freeze({
    food: '식비', transport: '교통', stay: '숙박', activity: '관광·체험',
    shopping: '쇼핑', supplies: '준비물', other: '기타'
});

export function checkExpenseVersion(original, current) {
    if (!current) throw new Error('이미 삭제된 지출이에요.');
    if (current.version !== original.version) throw new Error('다른 참여자가 먼저 수정했어요. 최신 내역을 다시 열어 주세요.');
}

export function localDate(now = new Date()) {
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export const currencies = Object.freeze({
    KRW: '한국 원', JPY: '일본 엔', USD: '미국 달러', EUR: '유로', CNY: '중국 위안',
    TWD: '대만 달러', HKD: '홍콩 달러', VND: '베트남 동', THB: '태국 바트', PHP: '필리핀 페소',
    SGD: '싱가포르 달러', MYR: '말레이시아 링깃', IDR: '인도네시아 루피아', GBP: '영국 파운드',
    AUD: '호주 달러', CAD: '캐나다 달러', CHF: '스위스 프랑', NZD: '뉴질랜드 달러'
});

function digits(currency) {
    if (!Object.hasOwn(currencies, currency)) throw new Error('통화를 선택해 주세요.');
    return ['KRW', 'JPY', 'VND'].includes(currency) ? 0 : 2;
}

// 입력 문자열을 최소 화폐 단위로 변환해 소수점 연산 오차를 피한다.
export function expenseFields({ date, category, currency, amount, note }) {
    if (!validDate(date)) throw new Error('지출 날짜를 확인해 주세요.');
    if (!Object.hasOwn(categories, category)) throw new Error('카테고리를 확인해 주세요.');
    const places = digits(currency);
    const raw = String(amount).trim();
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(raw)) {
        throw new Error('금액을 숫자로 입력해 주세요. 소수는 두 자리까지 가능해요.');
    }
    const [whole, fraction = ''] = raw.replaceAll(',', '').split('.');
    if (fraction.length > places) throw new Error(currency + ' 금액은 정수로 입력해 주세요.');
    const minor = Number(whole + fraction.padEnd(places, '0'));
    if (!Number.isSafeInteger(minor) || minor <= 0) throw new Error('0보다 큰 유효한 금액을 입력해 주세요.');
    if (note.length > 1000) throw new Error('비고는 1,000자까지 입력할 수 있어요.');
    return { date, category, currency, amount: minor, note: note.trim() };
}

export function amountInput({ amount, currency }) {
    if (!digits(currency)) return String(amount);
    const value = String(amount).padStart(3, '0');
    return value.slice(0, -2) + '.' + value.slice(-2);
}

export function money(amount, currency) {
    const [whole, fraction] = amountInput({ amount, currency }).split('.');
    return BigInt(whole).toLocaleString('ko-KR') + (fraction ? '.' + fraction : '') + ' ' + currency;
}

export function expenseTotals(rows) {
    const groups = new Map();
    for (const { currency, category, amount } of rows) {
        if (!groups.has(currency)) groups.set(currency, { currency, total: BigInt(0), subtotals: {} });
        const group = groups.get(currency);
        group.total += BigInt(amount);
        group.subtotals[category] = (group.subtotals[category] ?? BigInt(0)) + BigInt(amount);
    }
    return [...groups.values()].sort((a, b) => a.currency.localeCompare(b.currency));
}
