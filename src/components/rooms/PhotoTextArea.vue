<script setup>
import { onUnmounted, ref } from 'vue';
import { compressPhoto } from '@/utils/roomContent.mjs';

defineOptions({ inheritAttrs: false });
const text = defineModel({ type: String, required: true });
const photo = defineModel('photo', { type: String });
const processing = defineModel('processing', { type: Boolean });
const props = defineProps({ disabled: Boolean });
const error = ref('');
let active = true;

onUnmounted(() => {
    active = false;
    processing.value = false;
});

async function attach(file) {
    if (!file || processing.value || props.disabled) return;
    error.value = '';
    processing.value = true;
    try {
        const result = await compressPhoto(file);
        if (active) photo.value = result;
    } catch (reason) {
        if (active) error.value = reason instanceof DOMException
            ? '사진을 읽을 수 없습니다. 다른 파일을 선택해 주세요.'
            : reason.message;
    } finally {
        if (active) processing.value = false;
    }
}

function paste(event) {
    const files = Array.from(event.clipboardData?.files ?? []);
    const image = files.find(file => file.type.startsWith('image/'));
    if (!image) return;
    event.preventDefault();
    if (files.length > 1) {
        error.value = '사진은 한 장씩 붙여넣어 주세요.';
        return;
    }
    attach(image);
}

function choose(event) {
    attach(event.target.files[0]);
    event.target.value = '';
}
</script>

<template>
    <textarea v-bind="$attrs" v-model="text" :disabled="disabled" :required="!photo" @paste="paste"></textarea>
    <div class="mt-2 flex flex-wrap items-center gap-3 text-sm">
        <label class="cursor-pointer text-primary underline focus-within:ring-2">
            {{ photo ? '사진 교체' : '사진 첨부' }}
            <input class="sr-only" type="file" accept="image/jpeg,image/png,image/webp"
                :disabled="disabled || processing" @change="choose" />
        </label>
        <span v-if="processing" role="status">사진 압축 중…</span>
        <button v-else-if="photo" type="button" :disabled="disabled" @click="photo = ''; error = ''">사진 제거</button>
        <span v-else class="text-muted-color">입력란에 사진 붙여넣기 가능 · 1장</span>
    </div>
    <p v-if="error" role="alert" class="mt-2 text-red-500">{{ error }}</p>
    <img v-if="photo" :src="photo" class="mt-2 max-h-40 max-w-full rounded-lg" alt="첨부 사진 미리보기" />
</template>
