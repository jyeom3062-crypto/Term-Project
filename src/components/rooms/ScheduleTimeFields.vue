<script setup>
import { computed, ref, watch } from 'vue';
import { scheduleEnd, timeOptions } from '@/utils/travelTime.mjs';

const props = defineProps({ creating: Boolean });
const time = defineModel('time', { type: String, required: true });
const endTime = defineModel('endTime', { type: String, required: true });
const inputClass = 'w-full rounded-md border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2';

const duration = ref(null);
const automaticEnd = computed(() => props.creating ? scheduleEnd(time.value) : '');
const effectiveEnd = computed(() => endTime.value || automaticEnd.value);

function chooseDuration(value) {
    duration.value = value;
    endTime.value = scheduleEnd(time.value, value);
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
        <div v-if="creating" role="group" aria-label="시작 시각 기준 종료 시각 설정" class="col-span-2 grid grid-cols-3 gap-2">
            <button v-for="value in [10, 30, 60]" :key="value" type="button" :disabled="!time"
                :aria-pressed="duration === value" @click="chooseDuration(value)"
                class="rounded-md border py-2 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                :class="duration === value ? 'border-primary bg-primary text-primary-contrast' : 'border-surface text-primary'">
                {{ value === 60 ? '+1시간' : '+' + value + '분' }}
            </button>
        </div>
        <p v-if="time && effectiveEnd && effectiveEnd < time" role="status" class="col-span-2 text-primary">
            다음 날 {{ effectiveEnd }}에 종료됩니다.
        </p>
        <p v-if="time && endTime === time" role="alert" class="col-span-2 text-red-500">
            시작과 종료 시각을 다르게 선택해 주세요.
        </p>
    </div>
</template>
