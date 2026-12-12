<script setup>
import RoomContent from './RoomContent.vue';
import PhotoTextArea from './PhotoTextArea.vue';
import { ref, watch } from 'vue';
import {
    createComment,
    subscribeComments
} from '@/services/commentService';

const processingPhoto = ref(false);
const props = defineProps({
    roomId: {
        type: String,
        required: true
    },
    postId: {
        type: String,
        required: true
    },
    currentUid: {
        type: String,
        required: true
    }
});

const expanded = ref(false);
const comments = ref([]);
const loading = ref(false);
const listError = ref('');
const retryCount = ref(0);

const content = ref('');
const photo = ref('');
const saving = ref(false);
const saveError = ref('');
const successMessage = ref('');

watch(
    [
        expanded,
        () => props.roomId,
        () => props.postId,
        () => props.currentUid,
        retryCount
    ],
    ([isExpanded, roomId, postId], oldValues, onCleanup) => {
        comments.value = [];
        listError.value = '';
        loading.value = false;

        // 댓글을 펼친 게시글만 실시간 조회한다.
        if (!isExpanded) return;

        loading.value = true;
        let active = true;

        const unsubscribe = subscribeComments(
            roomId,
            postId,
            (result) => {
                if (!active) return;

                comments.value = result;
                loading.value = false;
                listError.value = '';
            },
            (error) => {
                if (!active) return;

                comments.value = [];
                loading.value = false;

                listError.value = error.code === 'permission-denied'
                    ? '댓글을 볼 수 없습니다. 게시글이 삭제되었거나 접근 권한이 없습니다.'
                    : '댓글을 불러오지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.';

                console.error('댓글 조회 실패:', error.code);
            }
        );

        onCleanup(() => {
            active = false;
            unsubscribe();
        });
    },
    { immediate: true }
);

async function submitComment() {
    if (processingPhoto.value || saving.value || loading.value || listError.value) return;

    saving.value = true;
    saveError.value = '';
    successMessage.value = '';

    try {
        await createComment(
            props.roomId,
            props.postId,
            content.value,
            photo.value
        );

        content.value = '';
        photo.value = '';
        successMessage.value = '댓글을 등록했습니다.';
    } catch (error) {
        if (error.code === 'comment/post-deleted') {
            saveError.value = error.message;
        } else if (error.code === 'permission-denied') {
            saveError.value =
                '댓글을 등록할 수 없습니다. 게시글과 방 참여 상태를 확인해 주세요.';
        } else if (error.code) {
            saveError.value =
                '등록하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.';
        } else {
            saveError.value = error.message;
        }

        console.error('댓글 등록 실패:', error.code ?? error.message);
    } finally {
        saving.value = false;
    }
}

function formatCreatedAt(value) {
    return value?.toDate
        ? value.toDate().toLocaleString('ko-KR')
        : '시간 확인 중';
}
</script>

<template>
    <div class="mt-4 border-t border-surface pt-3">
        <Button
            type="button"
            :label="expanded ? '댓글 접기' : '댓글 보기 · 작성'"
            icon="pi pi-comments"
            severity="secondary"
            text
            :disabled="saving || processingPhoto"
            :aria-expanded="expanded"
            :aria-controls="`comments-${postId}`"
            @click="expanded = !expanded"
        />

        <section
            v-if="expanded"
            :id="`comments-${postId}`"
            class="mt-3"
            aria-label="댓글"
        >
            <div v-if="loading" role="status" class="text-muted-color py-4">
                <i class="pi pi-spin pi-spinner mr-2" aria-hidden="true"></i>
                댓글을 불러오는 중입니다.
                <p class="text-sm mt-2">
                    오래 걸리면 인터넷 연결을 확인해 주세요.
                </p>
            </div>

            <div v-else-if="listError" class="py-4">
                <p role="alert" class="text-red-500 mb-3">
                    {{ listError }}
                </p>
                <Button
                    type="button"
                    label="다시 시도"
                    icon="pi pi-refresh"
                    severity="secondary"
                    @click="retryCount += 1"
                />
            </div>

            <template v-else>
                <p
                    v-if="comments.length === 0"
                    class="text-muted-color py-4"
                >
                    아직 댓글이 없습니다. 첫 의견을 남겨 보세요.
                </p>

                <template v-else>
                    <p class="text-sm text-muted-color mb-3">
                        최근 댓글 최대 50개를 작성순으로 표시합니다.
                    </p>

                    <ul class="list-none p-0 m-0 flex flex-col gap-3">
                        <li
                            v-for="comment in comments"
                            :key="comment.id"
                            class="border border-surface rounded-lg p-3"
                        >
                            <div class="flex flex-wrap gap-3 text-sm mb-2">
                                <span class="font-semibold">
                                    {{ comment.createdBy === currentUid ? '내 댓글' : '참여자 댓글' }}
                                </span>

                                <span class="text-muted-color">
                                    {{ comment.pending ? '저장 중' : formatCreatedAt(comment.createdAt) }}
                                </span>
                            </div>

                            <RoomContent :text="comment.content" :photo="comment.photo" />
                        </li>
                    </ul>
                </template>
            </template>

            <form class="mt-4" @submit.prevent="submitComment">
                <label :for="`comment-input-${postId}`" class="block mb-2">
                    댓글 작성
                </label>

                <PhotoTextArea
                    v-model:photo="photo"
                    v-model:processing="processingPhoto"
                    :id="`comment-input-${postId}`"
                    v-model="content"
                    rows="3"
                    maxlength="1000"
                    :disabled="saving"
                    placeholder="추천 의견이나 궁금한 점을 남겨 주세요."
                    class="w-full rounded-md border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2"
                />

                <div class="flex items-center justify-between gap-3 mt-2">
                    <span class="text-sm text-muted-color">
                        {{ content.length }} / 1,000
                    </span>

                    <Button
                        type="submit"
                        label="댓글 등록"
                        icon="pi pi-send"
                        :loading="saving"
                        :disabled="processingPhoto || saving || loading || !!listError"
                    />
                </div>

                <p v-if="saving" role="status" class="text-muted-color mt-3">
                    댓글을 등록하는 중입니다.
                </p>

                <p v-if="saveError" role="alert" class="text-red-500 mt-3">
                    {{ saveError }}
                </p>

                <p
                    v-if="successMessage"
                    role="status"
                    class="text-primary mt-3"
                >
                    {{ successMessage }}
                </p>
            </form>
        </section>
    </div>
</template>