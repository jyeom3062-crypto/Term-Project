<script setup>
import { timeOptions } from '@/utils/travelTime.mjs';

const time = defineModel('time', { type: String, required: true });
const endTime = defineModel('endTime', { type: String, required: true });
const inputClass = 'w-full rounded-md border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2';
</script>

<template>
    <div class="grid grid-cols-2 gap-3">
        <label>시작 시각 *
            <select v-model="time" required :class="inputClass" class="mt-2">
                <option value="" disabled>선택</option>
                <option v-for="value in timeOptions" :key="value" :value="value">{{ value }}</option>
            </select>
        </label>
        <label>종료 시각 *
            <select v-model="endTime" required :class="inputClass" class="mt-2">
                <option value="" disabled>선택</option>
                <option v-for="value in timeOptions" :key="value" :value="value">{{ value }}</option>
            </select>
        </label>
        <p v-if="time && endTime && endTime < time" role="status" class="col-span-2 text-primary">
            다음 날 {{ endTime }}에 종료됩니다.
        </p>
        <p v-if="time && endTime === time" role="alert" class="col-span-2 text-red-500">
            시작과 종료 시각을 다르게 선택해 주세요.
        </p>
    </div>
</template>
