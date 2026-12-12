<script setup>
import { computed, ref, watch } from 'vue';
import { DAY, STEP, minutes, scheduleEnd, timeOptions } from '@/utils/travelTime.mjs';

const props = defineProps({ creating: Boolean });
const time = defineModel('time', { type: String, required: true });
const endTime = defineModel('endTime', { type: String, required: true });
const inputClass = 'w-full rounded-md border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2';

const duration = ref(null);
const automaticEnd = computed(() => props.creating ? scheduleEnd(time.value) : '');
const effectiveEnd = computed(() => endTime.value || automaticEnd.value);

// The automatic ten-minute preview is only a fallback, not the first increment.
const selectedMinutes = computed(() => {
    if (!time.value || !endTime.value) return 0;
    return (minutes(endTime.value) - minutes(time.value) + DAY) % DAY;
});

function canAdjust(value) {
    const total = selectedMinutes.value + value;
    return !!time.value && total >= STEP && total < DAY;
}

function adjustDuration(value) {
    if (!canAdjust(value)) return;
    const total = selectedMinutes.value + value;
    duration.value = total;
    endTime.value = scheduleEnd(time.value, total);
}

function resetDuration() {
    duration.value = null;
    endTime.value = '';
}

watch(time, start => {
    if (!start) duration.value = null;
    else if (duration.value) endTime.value = scheduleEnd(start, duration.value);
});
</script>

<template>
    <div class="grid grid-cols-2 gap-3">
        <label>시작 시각 *
            <select v-model="time" required :class="inputClass" class="mt-2">
                <option value="" disabled>선택</option>
                <option v-for="value in timeOptions" :key="value" :value="value">{{ value }}</option>
            </select>
        </label>
        <label>종료 시각{{ creating ? '' : ' *' }}
            <select v-model="endTime" :required="!creating" @change="duration = null" :class="inputClass" class="mt-2">
                <option value="" :disabled="!creating">
                    {{ creating ? (automaticEnd ? automaticEnd + ' (자동)' : '자동 +10분') : '선택' }}
                </option>
                <option v-for="value in timeOptions" :key="value" :value="value">{{ value }}</option>
            </select>
        </label>
        <div v-if="creating" role="group" aria-label="일정 소요 시간 조절" class="col-span-2 grid grid-cols-3 gap-2">
            <button v-for="value in [10, 30, 60, -10, -30, -60]" :key="value" type="button"
                :disabled="!canAdjust(value)" @click="adjustDuration(value)"
                class="rounded-md border border-surface text-primary py-2 font-medium disabled:opacity-50 disabled:cursor-not-allowed">
                {{ value > 0 ? '+' : '−' }}{{ Math.abs(value) === 60 ? '1시간' : Math.abs(value) + '분' }}
            </button>
            <div v-if="time && endTime" class="col-span-3 flex items-center justify-between text-sm">
                <span aria-live="polite">총 {{ selectedMinutes }}분</span>
                <button type="button" class="text-primary font-medium py-1" @click="resetDuration">초기화</button>
            </div>
        </div>
        <p v-if="time && effectiveEnd && effectiveEnd < time" role="status" class="col-span-2 text-primary">
            다음 날 {{ effectiveEnd }}에 종료됩니다.
        </p>
        <p v-if="time && endTime === time" role="alert" class="col-span-2 text-red-500">
            시작과 종료 시각을 다르게 선택해 주세요.
        </p>
    </div>
</template>
