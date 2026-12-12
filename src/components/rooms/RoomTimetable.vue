<script setup>
import { computed, ref, watch } from 'vue';
import ScheduleActions from './ScheduleActions.vue';
import RoomContent from './RoomContent.vue';
import {
    DAY, STEP, clock, layoutDay, segmentsByDate, shiftDay, slotTimes, timeLabel, travelSpan, tripDayIndex
} from '@/utils/travelTime.mjs';

const props = defineProps({
    roomId: { type: String, required: true },
    schedules: { type: Array, required: true }
});
const actions = ref(null);
const selectedId = ref(null);
const selected = computed(() => props.schedules.find(row => row.id === selectedId.value));
const message = ref('');
const byDate = computed(() => segmentsByDate(props.schedules));
const span = computed(() => travelSpan(byDate.value));
const page = ref(0);
const enlarged = ref(false);
const pageSize = 60;
const pageCount = computed(() => Math.ceil(span.value.count / pageSize));
watch(pageCount, count => {
    page.value = Math.max(0, Math.min(page.value, count - 1));
});

const focusDate = ref('');
const focusIndex = computed(() => tripDayIndex(span.value, focusDate.value));
const lastDate = computed(() => span.value.count ? shiftDay(span.value.first, span.value.count - 1) : '');

// 실시간으로 여행 기간이 변경돼도 선택한 날짜를 기준으로 페이지를 맞춘다.
watch(focusIndex, index => {
    if (index < 0) focusDate.value = '';
    else page.value = Math.floor(index / pageSize);
});

function chooseDate(event) {
    const input = event.target;
    if (!input.value || tripDayIndex(span.value, input.value) >= 0) focusDate.value = input.value;
    else input.value = focusDate.value;
}

const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
const days = computed(() => {
    const offset = focusIndex.value >= 0 ? focusIndex.value : page.value * pageSize;
    const length = focusIndex.value >= 0 ? 1 : Math.min(pageSize, span.value.count - offset);
    return Array.from({ length }, (_, i) => {
        const date = shiftDay(span.value.first, offset + i);
        const weekday = weekdays[new Date(date).getUTCDay()];
        const blocks = layoutDay(byDate.value.get(date) ?? []);
        const lanes = blocks.reduce((max, block) => Math.max(max, block.columns), 1);
        return { date, weekday, blocks, lanes, number: offset + i + 1 };
    });
});

// 짧은 일정도 한 줄은 보이도록 모든 날짜에 동일한 눈금을 적용한다.
const slotHeight = computed(() => {
    if (enlarged.value) return 24;
    let shortest = 60;
    for (const day of days.value) {
        for (const block of day.blocks) shortest = Math.min(shortest, block.end - block.start);
    }
    return Math.max(5, Math.ceil(190 / Math.max(STEP, shortest)));
});

const hours = Array.from({ length: 25 }, (_, i) => clock(i * 60));
const slots = Array.from({ length: DAY / STEP }, (_, i) => i * STEP);
const colors = [
    ['#dbeafe', '#173e81'], ['#d1fae5', '#095744'], ['#fce7f3', '#872557'],
    ['#ede9fe', '#543297'], ['#ffedd5', '#883717'], ['#cffafe', '#155369']
];

function blockStyle(block) {
    // 같은 문서의 두 날짜 조각과 다른 참여자의 화면에서 색을 일치시킨다.
    let hash = 0;
    for (const char of block.row.id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    const [backgroundColor, color] = colors[hash % colors.length];
    return {
        backgroundColor, color,
        top: block.start / DAY * 100 + '%',
        height: (block.end - block.start) / DAY * 100 + '%',
        left: block.column / block.columns * 100 + '%',
        width: 100 / block.columns + '%'
    };
}

function addAt(date, start) {
    message.value = '';
    actions.value.open('create', { date, ...slotTimes(start), title: '', place: '', note: '' });
}

function manage(action) {
    const row = selected.value;
    selectedId.value = null;
    message.value = '';
    if (row) actions.value.open(action, row);
}
</script>

<template>
    <section class="pt-4 min-w-0" aria-label="여행 시간표">
        <div class="flex flex-wrap items-center gap-3 mb-3">
            <h2 class="text-xl font-semibold">여행 시간표</h2>
            <span v-if="span.count" class="text-muted-color">
                {{ span.first }} – {{ lastDate }} · {{ span.count }}일
            </span>
            <Button v-else label="첫 일정 추가" icon="pi pi-plus" @click="addAt('', 540)" />
        </div>
        <p v-if="message" role="status" class="mb-3 text-primary">{{ message }}</p>
        <p v-if="!span.count" class="text-muted-color">일정을 추가하면 여행 날짜에 맞춰 시간표가 만들어져요.</p>
        <template v-else>
            <div v-if="span.count > 1" class="flex flex-wrap items-center gap-2 mb-3">
                <Button label="전체 보기" size="small" :outlined="!!focusDate" :aria-pressed="!focusDate"
                    @click="focusDate = ''" />
                <div class="flex items-center gap-1 max-w-full">
                    <Button v-if="focusDate" icon="pi pi-chevron-left" text aria-label="이전 날"
                        :disabled="focusIndex === 0" @click="focusDate = shiftDay(focusDate, -1)" />
                    <label class="flex gap-2 items-center text-sm min-w-0 whitespace-nowrap">
                        하루 보기
                        <input type="date" aria-label="하루 보기 날짜" :value="focusDate" :min="span.first" :max="lastDate"
                            class="min-w-0 rounded-md border border-surface bg-surface-0 dark:bg-surface-950 text-color px-2 py-2"
                            @change="chooseDate" />
                    </label>
                    <Button v-if="focusDate" icon="pi pi-chevron-right" text aria-label="다음 날"
                        :disabled="focusDate === lastDate" @click="focusDate = shiftDay(focusDate, 1)" />
                </div>
            </div>
            <div class="flex items-center justify-between gap-2 mb-3">
                <p class="text-sm text-muted-color">빈칸을 누르면 10분 단위로 일정을 추가할 수 있어요.</p>
                <Button :label="enlarged ? '기본 배율' : '시간축 확대'" severity="secondary" size="small"
                    class="shrink-0" outlined @click="enlarged = !enlarged" />
            </div>
            <div v-if="!focusDate && pageCount > 1" class="flex gap-3 items-center mb-3">
                <Button label="이전" text :disabled="page === 0" @click="page--" />
                <span>{{ page + 1 }} / {{ pageCount }}</span>
                <Button label="다음" text :disabled="page + 1 >= pageCount" @click="page++" />
            </div>
            <div :key="page" :style="{ '--slot': slotHeight + 'px' }" class="board border border-surface rounded-xl" tabindex="0" aria-label="날짜별 시간표">
                <div class="axis">
                    <div class="heading">시간</div>
                    <div class="track">
                        <span v-for="(hour, i) in hours" :key="hour" :style="{ top: i / 24 * 100 + '%' }">{{ hour }}</span>
                    </div>
                </div>
                <div v-for="day in days" :key="day.date" class="day" :style="{ minWidth: day.lanes * 176 + 'px' }">
                    <button type="button" class="heading w-full" :disabled="span.count === 1"
                        :aria-label="focusDate ? '전체 시간표 보기' : day.date + ' 하루만 보기'"
                        @click="focusDate = focusDate ? '' : day.date">
                        <strong>{{ day.number }}일차</strong>
                        <span>{{ day.date.slice(5).replace('-', '/') }} ({{ day.weekday }})</span>
                    </button>
                    <div class="track">
                        <button v-for="start in slots" :key="start" type="button" class="slot"
                            :aria-label="day.date + ' ' + clock(start) + ' 일정 추가'"
                            :disabled="day.blocks.some(block => block.start < start + STEP && block.end > start)"
                            @click="addAt(day.date, start)">
                            <span>{{ clock(start) }} +</span>
                        </button>
                        <button v-for="block in day.blocks" :key="block.row.id" type="button"
                            class="event" :class="{ compact: (block.end - block.start) * slotHeight / STEP < 39 }"
                            :style="blockStyle(block)" :title="block.row.title + ' · ' + timeLabel(block.row)"
                            @click="selectedId = block.row.id">
                            <strong>{{ block.row.title }}</strong>
                            <span>{{ block.row.endTime ? clock(block.start) + '–' + clock(block.end) : block.row.time + ' · 종료 미정' }}</span>
                        </button>
                    </div>
                </div>
            </div>
        </template>

        <Dialog :visible="!!selected" modal header="일정 상세" :style="{ width: '30rem', maxWidth: '94vw' }"
            @update:visible="selectedId = null">
            <template v-if="selected">
                <h3 class="text-lg font-semibold break-words">{{ selected.title }}</h3>
                <p class="mt-2">{{ selected.date }} · {{ timeLabel(selected) }}</p>
                <p v-if="selected.place" class="mt-3 break-words">{{ selected.place }}</p>
                <RoomContent v-if="selected.note || selected.photo" class="mt-3" :text="selected.note" :photo="selected.photo" />
                <div class="flex justify-end gap-2 mt-5">
                    <Button label="수정" :disabled="selected.pending" @click="manage('edit')" />
                    <Button label="삭제" severity="danger" outlined :disabled="selected.pending" @click="manage('delete')" />
                </div>
            </template>
        </Dialog>
        <ScheduleActions ref="actions" :room-id="roomId" @completed="message = $event" />
    </section>
</template>

<style scoped>
.board {

    --edge: var(--surface-border, #d5dbe5);
    display: flex;
    overflow: auto;
    max-height: 78vh;
    isolation: isolate;
}
.axis, .day {
    background: var(--surface-card, white);
    height: max-content;
    padding-bottom: 14px;
}
.axis {
    position: sticky;
    left: 0;
    z-index: 3;
    flex: 0 0 58px;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
}
.day {
    flex: 1 0 0;
    border-left: 1px solid var(--edge);
}
.heading {
    position: sticky;
    top: 0;
    z-index: 2;
    height: 54px;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 7px;
    background: inherit;
    border-bottom: 1px solid var(--edge);
}
button.heading:enabled { cursor: pointer; }
button.heading:enabled:hover { color: var(--p-primary-color); }
.heading span, .axis span { color: var(--text-color-secondary); }
.track { position: relative; height: calc(144 * var(--slot)); }
.axis span { position: absolute; right: 7px; transform: translateY(-50%); }
.axis span:first-child { transform: none; }
.slot {
    display: block;
    width: 100%;
    height: var(--slot);
    border-bottom: 1px solid color-mix(in srgb, var(--edge), transparent 65%);
    color: var(--p-primary-color);
    font-size: 12px;
}
.slot:nth-child(6n) { border-color: var(--edge); }
.slot { position: relative; }
.slot span { visibility: hidden; position: absolute; inset: 50% 0 auto; transform: translateY(-50%); pointer-events: none; }
.slot:enabled:is(:hover, :focus-visible) { background: color-mix(in srgb, currentColor 8%, transparent); }
.slot:enabled:is(:hover, :focus-visible) span { visibility: visible; }
.event {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: 2px 6px;
    border: 1px solid var(--surface-card, white);
    border-radius: 6px;
    text-align: left;
    overflow: hidden;
    line-height: 16px;
}
.event strong { max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.event span { font-size: 12px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.event.compact { flex-direction: row; align-items: center; justify-content: space-between; gap: 4px; padding-block: 0; }
.event:focus-visible, .slot:focus-visible { outline: 2px solid var(--p-primary-color); outline-offset: -2px; }
</style>
