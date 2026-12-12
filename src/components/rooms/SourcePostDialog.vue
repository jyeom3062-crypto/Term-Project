<script setup>
import RoomContent from './RoomContent.vue';
import PostComments from './PostComments.vue';
import { onMounted, ref } from 'vue';
import { getRoomPost } from '@/services/postService';

const props = defineProps({
    roomId: { type: String, required: true },
    currentUid: String,
    postId: { type: String, required: true }
});
const emit = defineEmits(['close']);
const post = ref(null);
const message = ref('게시글을 불러오는 중입니다.');

onMounted(async () => {
    try {
        post.value = await getRoomPost(props.roomId, props.postId);
        if (!post.value) message.value = '삭제된 게시글입니다.';
    } catch {
        message.value = '게시글을 열 수 없습니다. 연결 상태와 방 참여 여부를 확인해 주세요.';
    }
});
</script>

<template>
    <Dialog :visible="true" modal header="원문 게시글" class="w-full max-w-xl"
        @update:visible="emit('close')">
        <template v-if="post">
            <h3 class="font-semibold break-words">{{ post.title }}</h3>
            <RoomContent class="mt-3" :text="post.content" :photo="post.photo" />
            <PostComments v-if="currentUid" :room-id="roomId" :post-id="postId" :current-uid="currentUid" />
        </template>
        <p v-else role="status">{{ message }}</p>
    </Dialog>
</template>
