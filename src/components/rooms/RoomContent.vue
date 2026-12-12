<script setup>
import { computed } from 'vue';
import { roomPhotos, splitLinks } from '@/utils/roomContent.mjs';

const props = defineProps({
    text: { type: String, default: '' },
    photo: [String, Array]
});
const images = computed(() => roomPhotos(props.photo));
const parts = computed(() => splitLinks(props.text));
</script>

<template>
    <div class="min-w-0">
        <p v-if="text" class="whitespace-pre-wrap [overflow-wrap:anywhere]">
            <template v-for="(part, index) in parts" :key="index">
                <a v-if="part.href" :href="part.href" target="_blank" rel="noopener noreferrer"
                    class="text-primary underline">{{ part.text }}</a>
                <template v-else>{{ part.text }}</template>
            </template>
        </p>
        <img v-for="(image, index) in images" :key="index" :src="image" loading="lazy" :alt="'첨부 사진 ' + (index + 1)"
            class="mt-3 max-w-full max-h-96 rounded-lg object-contain" />
    </div>
</template>
