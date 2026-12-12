<script setup>
import { computed, onUnmounted, ref } from 'vue';
import { compressPhoto, MAX_PHOTOS, roomPhotos } from '@/utils/roomContent.mjs';

defineOptions({ inheritAttrs: false });
const text = defineModel({ type: String, required: true });
const photo = defineModel('photo', { type: [String, Array] });
const processing = defineModel('processing', { type: Boolean });
const props = defineProps({ disabled: Boolean, optional: Boolean });
const images = computed(() => roomPhotos(photo.value));
const error = ref('');
let active = true;

onUnmounted(() => {
    active = false;
    processing.value = false;
});

function updatePhotos(items) {
    photo.value = items.length > 1 ? items : items[0] ?? '';
    error.value = '';
}

async function attach(files) {
    if (!files.length || processing.value || props.disabled) return;
    if (images.value.length + files.length > MAX_PHOTOS) {
        error.value = '사진은 최대 ' + MAX_PHOTOS + '장까지 첨부할 수 있어요. 선택한 사진은 추가되지 않았어요.';
        return;
    }
    error.value = '';
    processing.value = true;
    try {
        const next = [...images.value];
        for (const file of files) {
            next.push(await compressPhoto(file));
            if (!active) return;
        }
        updatePhotos(next);
    } catch (reason) {
        if (active) error.value = reason instanceof DOMException
            ? '사진을 읽을 수 없습니다. 다른 파일을 선택해 주세요.'
            : reason.message;
    } finally {
        if (active) processing.value = false;
    }
}

function paste(event) {
    const images = Array.from(event.clipboardData?.files ?? []).filter(file => file.type.startsWith('image/'));
    if (!images.length) return;
    event.preventDefault();
    attach(images);
}

function choose(event) {
    attach(Array.from(event.target.files));
    event.target.value = '';
}
</script>

<template>
    <textarea v-bind="$attrs" v-model="text" :disabled="disabled" :required="!optional && !images.length" @paste="paste"></textarea>
    <div class="mt-2 flex flex-wrap items-center gap-3 text-sm">
        <label v-if="images.length < MAX_PHOTOS" class="cursor-pointer text-primary underline focus-within:ring-2">
            사진 첨부
            <input class="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp"
                :disabled="disabled || processing" @change="choose" />
        </label>
        <span v-if="processing" role="status">사진 압축 중…</span>
        <span v-else class="text-muted-color">사진 붙여넣기 가능 · {{ images.length }}/{{ MAX_PHOTOS }}장</span>
    </div>
    <p v-if="error" role="alert" class="mt-2 text-red-500">{{ error }}</p>
    <div v-if="images.length" class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div v-for="(image, index) in images" :key="index" class="min-w-0 text-center">
            <img :src="image" class="w-full h-28 rounded-lg object-contain" :alt="'첨부 사진 미리보기 ' + (index + 1)" />
            <button type="button" class="py-2 text-sm text-primary" :disabled="disabled || processing"
                :aria-label="(index + 1) + '번째 사진 제거'" @click="updatePhotos(images.filter((_, i) => i !== index))">사진 제거</button>
        </div>
    </div>
</template>
