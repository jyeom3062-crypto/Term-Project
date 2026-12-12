<script setup>
import RoomContent from './RoomContent.vue';
import { onUnmounted, ref } from 'vue';
import { subscribeNoticePost } from '@/services/postService';

const props = defineProps({
    roomId: { type: String, required: true },
    postId: { type: String, required: true },
    isOwner: Boolean,
    busy: Boolean
});
const emit = defineEmits(['unpin']);
const post = ref(null);
const message = ref('공지를 불러오는 중입니다.');
const expanded = ref(false);

const unsubscribe = subscribeNoticePost(props.roomId, props.postId, result => {
    post.value = result;
    message.value = result ? '' : '원문이 삭제된 공지입니다.';
}, () => {
    post.value = null;
    message.value = '공지를 불러올 수 없습니다. 페이지를 새로고침해 주세요.';
});

onUnmounted(unsubscribe);
</script>

<template>
    <section id="room-notice" tabindex="-1" aria-label="방 공지" class="card">
        <div class="flex flex-wrap items-center gap-3">
            <span class="font-semibold text-primary">
                <i class="pi pi-megaphone mr-1" aria-hidden="true"></i>공지
            </span>
            <button
                v-if="post"
                type="button"
                class="min-w-0 flex-1 text-left font-semibold break-words"
                :aria-expanded="expanded"
                @click="expanded = !expanded"
            >
                {{ post.title }}
                <i :class="expanded ? 'pi pi-chevron-up' : 'pi pi-chevron-down'" aria-hidden="true"></i>
            </button>
            <span v-else role="status">{{ message }}</span>
            <Button v-if="isOwner" type="button" label="고정 해제" severity="secondary"
                text :disabled="busy" @click="emit('unpin')" />
        </div>
        <RoomContent v-if="expanded && post" class="mt-3" :text="post.content" :photo="post.photo" />
    </section>
</template>
