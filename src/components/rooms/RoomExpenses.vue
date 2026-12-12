<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { orderedExpenses, moveExpense } from '@/utils/expenseOrder.mjs';
import RoomContent from './RoomContent.vue';
import { categories, currencies, expenseTotals, money, localDate, amountInput } from '@/utils/expenses.mjs';
import { changeExpense, createExpense, subscribeExpenses } from '@/services/expenseService';

const props = defineProps({
    roomId: { type: String, required: true },
    currentUid: { type: String, required: true },
    isOwner: Boolean
});

const scope = ref('shared');
const ledger = computed(() => ({ roomId: props.roomId, uid: props.currentUid, scope: scope.value }));
const personal = computed(() => scope.value === 'personal');
const label = computed(() => personal.value ? '내 지출' : '공금');
const rows = ref([]);
const totals = computed(() => expenseTotals(rows.value));
const filter = ref('');
const sortBy = ref('amount');
const direction = ref('desc');
const manualIds = ref([]);
const orderWarning = ref('');
const orderKey = computed(() => JSON.stringify(['expenseOrder', props.currentUid, props.roomId, scope.value]));
const ordered = computed(() => orderedExpenses(rows.value, sortBy.value, direction.value, manualIds.value));
const visible = computed(() => ordered.value.filter(row => !filter.value || row.category === filter.value));
const drag = ref(null);

watch(orderKey, key => {
    orderWarning.value = '';
    manualIds.value = [];
    sortBy.value = 'amount';
    direction.value = 'desc';
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (!saved) return;
        if (Array.isArray(saved.ids) && saved.ids.every(id => typeof id === 'string')) manualIds.value = saved.ids;
        if (saved.sortBy === 'manual' && manualIds.value.length) sortBy.value = 'manual';
        if (saved.sortBy === 'date') sortBy.value = 'date';
        if (saved.direction === 'asc') direction.value = 'asc';
    } catch {
        orderWarning.value = '저장된 정렬 설정을 불러오지 못했어요.';
    }
}, { immediate: true });

function rememberOrder() {
    try {
        localStorage.setItem(orderKey.value, JSON.stringify({
            sortBy: sortBy.value, direction: direction.value, ids: manualIds.value
        }));
        orderWarning.value = '';
    } catch {
        orderWarning.value = '이 브라우저에 순서를 저장할 수 없어 현재 화면에만 적용했어요.';
    }
}

function move(from, to) {
    const next = moveExpense(ordered.value, visible.value, from, to);
    if (!next) return;
    manualIds.value = next;
    sortBy.value = 'manual';
    rememberOrder();
}

const edgeSize = 32;
let frame = 0;
let lastTick = 0;

function stopDrag() {
    cancelAnimationFrame(frame);
    frame = 0;
    drag.value = null;
    window.removeEventListener('blur', stopDrag);
}

onBeforeUnmount(stopDrag);

function startDrag(event, id) {
    if (drag.value || !event.isPrimary || event.button !== 0 || visible.value.length < 2) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const list = event.currentTarget.closest('[data-expense-id]').parentElement;
    drag.value = {
        pointer: event.pointerId, from: id, to: id, list,
        topInset: Math.max(edgeSize, document.querySelector('.layout-topbar')?.getBoundingClientRect().bottom ?? 0),
        startY: event.clientY, y: event.clientY, x: event.clientX
    };
    window.addEventListener('blur', stopDrag);
}

function edgeSpeed(state) {
    // A stationary press near the edge must not start scrolling.
    const distance = state.y - state.startY;
    if (distance < -6 && state.y < edgeSize) return -Math.min(1, (edgeSize - state.y) / edgeSize);
    if (distance > 6 && state.y > window.innerHeight - edgeSize) {
        return Math.min(1, (state.y - window.innerHeight + edgeSize) / edgeSize);
    }
    return 0;
}

function updateTarget(state) {
    const first = state.list.querySelector('[data-expense-id]');
    const last = state.list.querySelector('[data-expense-id]:last-of-type');
    if (!first || !last) return;
    const top = first.getBoundingClientRect();
    const bottom = last.getBoundingClientRect();
    const x = Math.max(top.left + 1, Math.min(top.right - 1, state.x));
    const y = Math.max(0, Math.min(window.innerHeight - 1, state.y));
    // Look through the fixed header and keep the end rows reachable at the page limits.
    const row = document.elementsFromPoint(x, y).find(el => el.hasAttribute('data-expense-id') && state.list.contains(el));
    state.to = row?.dataset.expenseId;
    if (y < top.top && edgeSpeed(state) < 0) state.to = first.dataset.expenseId;
    if (y >= bottom.bottom && edgeSpeed(state) > 0) state.to = last.dataset.expenseId;
    return { top: top.top, bottom: bottom.bottom };
}

function scrollAtEdge(now) {
    frame = 0;
    const state = drag.value;
    if (!state) return;
    const speed = edgeSpeed(state);
    if (!speed) return;
    const bounds = updateTarget(state);
    if (!bounds) return;
    const remaining = speed < 0 ? state.topInset - bounds.top : bounds.bottom - window.innerHeight + edgeSize;
    if (remaining <= 0) return;
    const step = Math.min(remaining, Math.max(1, Math.abs(speed) * 0.62 * Math.min(32, now - lastTick)));
    lastTick = now;
    const before = window.scrollY;
    window.scrollBy({ top: Math.sign(speed) * step, behavior: 'instant' });
    if (window.scrollY !== before) frame = requestAnimationFrame(scrollAtEdge);
}

function trackDrag(event) {
    const state = drag.value;
    if (state?.pointer !== event.pointerId) return;
    state.x = event.clientX;
    state.y = event.clientY;
    updateTarget(state);
    if (!frame && edgeSpeed(state)) {
        lastTick = performance.now();
        frame = requestAnimationFrame(scrollAtEdge);
    }
}

function finishDrag(event) {
    if (drag.value?.pointer !== event.pointerId) return;
    trackDrag(event);
    const { from, to } = drag.value;
    stopDrag();
    move(from, to);
}

const retry = ref(0);
const loading = ref(true);
const listError = ref('');
const original = ref(null);
const draft = ref({});
const mode = ref('');
const saving = ref(false);
const error = ref('');
const field = 'mt-1 block w-full min-w-0 rounded-lg border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2';

function message(e) {
    if (e.code === 'permission-denied') return '방 참여 여부와 가계부 권한을 확인해 주세요.';
    return e.code ? '연결 상태를 확인하고 다시 시도해 주세요.' : e.message;
}

watch([ledger, retry], ([target], previous, onCleanup) => {
    rows.value = [];
    filter.value = '';
    stopDrag();
    draft.value = {};
    original.value = null;
    mode.value = '';
    loading.value = true;
    listError.value = '';
    onCleanup(subscribeExpenses(target, items => {
        loading.value = false;
        rows.value = items;
    }, e => {
        rows.value = [];
        loading.value = false;
        mode.value = '';
        listError.value = message(e);
    }));
}, { immediate: true });

function open(row = null, action = 'edit') {
    original.value = row;
    draft.value = row ? { ...row, amount: amountInput(row) } : {
        category: filter.value || 'food', date: localDate(), amount: '', note: '', currency: 'KRW'
    };
    mode.value = action;
    error.value = '';
}

async function save() {
    if (saving.value || !mode.value) return;
    saving.value = true;
    error.value = '';
    try {
        if (!original.value) await createExpense(ledger.value, draft.value);
        else await changeExpense(ledger.value, original.value, mode.value === 'delete' ? null : draft.value);
        if (mode.value !== 'delete' && filter.value && filter.value !== draft.value.category) filter.value = '';
        mode.value = '';
    } catch (e) {
        error.value = message(e);
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <section class="pt-4 min-w-0" aria-label="여행 가계부">
        <div class="flex flex-wrap justify-between items-center gap-3 mb-3">
            <h2 class="text-xl font-semibold">여행 가계부</h2>
            <div class="flex gap-2" role="group" aria-label="가계부 종류">
                <Button label="공금" icon="pi pi-users" size="small" :outlined="personal" :aria-pressed="!personal"
                    :disabled="saving" @click="scope = 'shared'" />
                <Button label="내 지출" icon="pi pi-lock" size="small" :outlined="!personal" :aria-pressed="personal"
                    :disabled="saving" @click="scope = 'personal'" />
            </div>
        </div>
        <p class="text-muted-color mb-5">{{ personal
            ? '나만 볼 수 있는 개인 지출이에요. 공금 합계에는 포함되지 않아요.'
            : '함께 쓴 공금만 기록해 주세요. 방 참여자 모두가 보고 수정할 수 있어요.' }}</p>
        <p v-if="loading" role="status">지출 내역을 불러오는 중입니다.</p>
        <div v-else-if="listError">
            <p role="alert" class="text-red-500 mb-3">{{ listError }}</p>
            <Button label="다시 시도" @click="retry++" />
        </div>
        <template v-else>
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 class="text-lg font-semibold">{{ label }} 합계 · {{ rows.length }}건</h3>
                <Button :label="label + ' 추가'" icon="pi pi-plus" @click="open()" />
            </div>
            <p v-if="!rows.length" class="border border-surface rounded-xl py-8 text-center text-muted-color">
                아직 등록한 {{ label }} 내역이 없어요.
            </p>
            <template v-else>
                <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 mb-5">
                    <section v-for="group in totals" :key="group.currency" :aria-label="group.currency + ' 합계'"
                        class="min-w-0 rounded-xl border border-surface p-4 tabular-nums">
                        <p class="text-muted-color text-sm">{{ currencies[group.currency] }}</p>
                        <strong class="block text-2xl text-primary my-2 break-all">{{ money(group.total, group.currency) }}</strong>
                        <dl class="border-t border-surface pt-3 flex flex-col gap-2">
                            <div v-for="(amount, key) in group.subtotals" :key="key" class="flex flex-wrap justify-between gap-1">
                                <dt>{{ categories[key] }}</dt>
                                <dd class="font-semibold break-all">{{ money(amount, group.currency) }}</dd>
                            </div>
                        </dl>
                    </section>
                </div>
                <div class="flex flex-wrap justify-between items-center gap-2 mb-3">
                    <h3 class="font-semibold">지출 내역 · {{ visible.length }}건</h3>
                    <div class="flex flex-wrap gap-2">
                        <select v-model="filter" :class="field" style="width:auto" aria-label="내역 카테고리 필터">
                            <option value="">전체 카테고리</option>
                            <option v-for="(name, key) in categories" :key="key" :value="key">{{ name }}</option>
                        </select>
                        <select v-model="sortBy" :class="field" style="width:auto" aria-label="내역 정렬" @change="rememberOrder">
                            <option value="amount">금액순</option>
                            <option value="date">날짜순</option>
                            <option v-if="manualIds.length" value="manual">사용자 지정순</option>
                        </select>
                        <select v-if="sortBy !== 'manual'" v-model="direction" :class="field" style="width:auto"
                            aria-label="정렬 방향" @change="rememberOrder">
                            <option value="desc">내림차순</option>
                            <option value="asc">오름차순</option>
                        </select>
                    </div>
                </div>
                <p v-if="orderWarning" role="alert" class="text-red-500 mb-2">{{ orderWarning }}</p>
                <p v-if="visible.length > 1" class="text-muted-color text-sm mb-2">
                    왼쪽 손잡이를 드래그하거나 손잡이에서 ↑ ↓ 키를 누르면 이 브라우저에 순서가 저장돼요.
                </p>
                <p v-if="!visible.length" class="text-muted-color">해당 카테고리에 지출 내역이 없어요.</p>
                <article v-for="(row, index) in visible" :key="row.id" :data-expense-id="row.id"
                    class="border-t border-surface py-3"
                    :class="{ 'opacity-50': drag?.from === row.id, 'ring-2 ring-primary': drag?.to === row.id && drag.from !== row.id }">
                    <div class="flex flex-wrap items-center gap-2">
                        <button v-if="visible.length > 1" type="button" class="touch-none select-none cursor-grab active:cursor-grabbing p-2 rounded-lg text-muted-color hover:text-primary"
                            :aria-label="(index + 1) + '번째 지출 순서 변경'" aria-keyshortcuts="ArrowUp ArrowDown"
                            @pointerdown="startDrag($event, row.id)" @pointermove="trackDrag" @pointerup="finishDrag"
                            @touchstart.prevent @touchmove.prevent @contextmenu.prevent
                            @lostpointercapture="stopDrag" @pointercancel="stopDrag"
                            @keydown.up.prevent="move(row.id, visible[index - 1]?.id)"
                            @keydown.down.prevent="move(row.id, visible[index + 1]?.id)">
                            <i class="pi pi-bars pointer-events-none" aria-hidden="true"></i>
                        </button>
                        <span class="text-muted-color">{{ row.date }}</span>
                        <span class="font-semibold text-primary">{{ categories[row.category] }}</span>
                        <small v-if="!personal">{{ row.createdBy === currentUid ? '내가 등록' : '참여자가 등록' }}</small>
                        <div class="ml-auto flex items-center gap-1 min-w-0">
                            <strong class="tabular-nums break-all">{{ money(row.amount, row.currency) }}</strong>
                            <Button icon="pi pi-pencil" text rounded severity="secondary" aria-label="지출 수정" @click="open(row)" />
                            <Button v-if="row.createdBy === currentUid || (!personal && isOwner)" icon="pi pi-trash"
                                text rounded severity="danger" aria-label="지출 삭제" @click="open(row, 'delete')" />
                        </div>
                    </div>
                    <RoomContent v-if="row.note" :text="row.note" class="mt-2" />
                </article>
            </template>
        </template>

        <Dialog :visible="!!mode" modal :header="label + ' ' + (mode === 'delete' ? '삭제' : original ? '수정' : '추가')"
            :style="{ width: '32rem', maxWidth: '94vw' }" :closable="!saving" :close-on-escape="!saving" @update:visible="mode = ''">
            <form v-if="mode" @submit.prevent="save">
                <p v-if="mode === 'delete'">{{ original.date }} · {{ categories[original.category] }} ·
                    {{ money(original.amount, original.currency) }} 내역을 삭제할까요?</p>
                <fieldset v-else :disabled="saving" class="flex flex-col gap-3 min-w-0 border-0 p-0 m-0">
                    <p class="text-muted-color">{{ personal ? '나만 볼 수 있어요.' : '방 전체에 공유되는 지출이에요.' }}</p>
                    <label>지출일
                        <input v-model="draft.date" type="date" required min="1000-01-01" max="9999-12-31" :class="field" />
                    </label>
                    <label>카테고리
                        <select v-model="draft.category" :class="field" aria-label="카테고리">
                            <option v-for="(name, key) in categories" :key="key" :value="key">{{ name }}</option>
                        </select>
                    </label>
                    <label>통화
                        <select v-model="draft.currency" :class="field" aria-label="통화">
                            <option v-for="(name, key) in currencies" :key="key" :value="key">{{ key }} · {{ name }}</option>
                        </select>
                    </label>
                    <label>금액
                        <input v-model="draft.amount" required inputmode="decimal" maxlength="24" placeholder="0" :class="field" />
                    </label>
                    <label>비고
                        <textarea v-model="draft.note" rows="3" maxlength="1000" :class="field" placeholder="지출 내용이나 영수증 링크"></textarea>
                    </label>
                </fieldset>
                <p v-if="error" role="alert" class="text-red-500 mt-3">{{ error }}</p>
                <div class="flex justify-end gap-2 mt-4">
                    <Button type="button" label="취소" severity="secondary" :disabled="saving" @click="mode = ''" />
                    <Button type="submit" :label="mode === 'delete' ? '삭제' : '저장'" :severity="mode === 'delete' ? 'danger' : 'primary'"
                        :loading="saving" :disabled="saving" />
                </div>
            </form>
        </Dialog>
    </section>
</template>
