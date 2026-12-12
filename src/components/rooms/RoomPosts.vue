<script setup>
import RoomContent from './RoomContent.vue';
import PhotoTextArea from './PhotoTextArea.vue';
import { computed, reactive, ref, watch } from 'vue';
import { MAX_CANDIDATES, recentCandidateIds } from '@/utils/candidatePoll.mjs';
import {
    POST_CATEGORIES,
    createPost,
    subscribePosts
} from '@/services/postService';
import PostActions from '@/components/rooms/PostActions.vue';
import PostComments from '@/components/rooms/PostComments.vue';

const processingPhoto = ref(false);
const props = defineProps({
    isOwner: Boolean,
    pinnedPostId: String,
    changingNotice: Boolean,
    roomId: {
        type: String,
        required: true
    },
    currentUid: {
        type: String,
        required: true
    }
});

const posts = ref([]);
const emit = defineEmits(['schedule-post', 'candidate-poll', 'pin']);
const candidateIds = ref([]);
const recentIds = computed(() => recentCandidateIds(posts.value));
const candidates = computed(() => candidateIds.value
    .map(id => posts.value.find(post => post.id === id && !post.pending))
    .filter(Boolean));

watch(posts, () => {
    candidateIds.value = candidates.value.map(post => post.id);
});
const postActions = ref(null);
const loading = ref(true);
const listError = ref('');
const retryCount = ref(0);

const saving = ref(false);
const saveError = ref('');
const successMessage = ref('');

const form = reactive({
    category: 'other',
    title: '',
    photo: '',
    content: ''
});

const inputClass =
    'w-full rounded-md border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2';

watch(
    [() => props.roomId, () => props.currentUid, retryCount],
    ([roomId], oldValues, onCleanup) => {
        posts.value = [];
        loading.value = true;
        listError.value = '';

        let active = true;

        const unsubscribe = subscribePosts(
            roomId,
            (result) => {
                if (!active) return;

                posts.value = result;
                loading.value = false;
                listError.value = '';
            },
            (error) => {
                if (!active) return;

                posts.value = [];
                loading.value = false;

                listError.value = error.code === 'permission-denied'
                    ? '게시글을 조회할 권한이 없습니다. 방 참여 여부와 Firestore 규칙을 확인해 주세요.'
                    : '게시글을 불러오지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.';

                console.error('게시글 조회 실패:', error.code);
            }
        );

        onCleanup(() => {
            active = false;
            unsubscribe();
        });
    },
    { immediate: true }
);

async function submitPost() {
    if (processingPhoto.value || saving.value || loading.value || listError.value) return;

    saving.value = true;
    saveError.value = '';
    successMessage.value = '';

    try {
        await createPost(props.roomId, { ...form });

        form.title = '';
        form.content = '';
        form.photo = '';
        form.category = 'other';

        successMessage.value = '게시글을 등록했습니다.';
    } catch (error) {
        if (error.code === 'permission-denied') {
            saveError.value =
                '게시글을 등록할 권한이 없습니다. 방 참여 여부와 Firestore 규칙을 확인해 주세요.';
        } else if (error.code) {
            saveError.value =
                '등록하지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.';
        } else {
            saveError.value = error.message;
        }

        console.error('게시글 등록 실패:', error.code ?? error.message);
    } finally {
        saving.value = false;
    }
}

function formatCreatedAt(value) {
    return value?.toDate
        ? value.toDate().toLocaleString('ko-KR')
        : '시간 확인 중';
}

function onPostCompleted(message) {
    saveError.value = '';
    successMessage.value = message;
}

</script>

<template>
    <div class="pt-4">
        <div class="mb-6">
            <h2 class="text-xl font-semibold mb-2">여행 게시판</h2>
            <p class="text-muted-color">
                가고 싶은 장소와 여행 정보를 함께 공유해 보세요.
            </p>
        </div>

        <form
            class="border border-surface rounded-xl p-5 mb-6"
            @submit.prevent="submitPost"
        >
            <h3 class="font-semibold mb-4">글 작성</h3>

            <fieldset :disabled="saving" class="border-0 p-0 m-0 min-w-0">
                <div class="flex flex-col gap-4">
                    <div>
                        <label for="post-category" class="block mb-2">
                            분류
                        </label>
                        <select
                            id="post-category"
                            v-model="form.category"
                            :class="inputClass"
                        >
                            <option
                                v-for="(label, value) in POST_CATEGORIES"
                                :key="value"
                                :value="value"
                            >
                                {{ label }}
                            </option>
                        </select>
                    </div>

                    <div>
                        <label for="post-title" class="block mb-2">
                            제목 *
                        </label>
                        <InputText
                            id="post-title"
                            v-model="form.title"
                            class="w-full"
                            placeholder="예: 둘째 날 점심으로 이 식당 어때?"
                            maxlength="100"
                            required
                        />
                    </div>

                    <div>
                        <label for="post-content" class="block mb-2">
                            내용 또는 사진 *
                        </label>
                        <PhotoTextArea
                            v-model:photo="form.photo"
                            v-model:processing="processingPhoto"
                            id="post-content"
                            v-model="form.content"
                            rows="6"
                            maxlength="5000"
                            placeholder="추천 이유, 가격, 이동 방법 등을 적어 주세요."
                            :class="inputClass"
                        />
                        <p class="text-sm text-muted-color text-right mt-1">
                            {{ form.content.length }} / 5,000
                        </p>
                    </div>
                </div>

                <div class="mt-4">
                    <Button
                        type="submit"
                        label="글 등록"
                        icon="pi pi-pencil"
                        :loading="saving"
                        :disabled="processingPhoto || saving || loading || !!listError"
                    />
                </div>
            </fieldset>

            <p v-if="saving" role="status" class="text-muted-color mt-3">
                서버에 저장하는 중입니다. 오래 걸리면 인터넷 연결을 확인해 주세요.
            </p>

            <p v-if="saveError" role="alert" class="text-red-500 mt-3">
                {{ saveError }}
            </p>

            <p v-if="successMessage" role="status" class="text-primary mt-3">
                {{ successMessage }}
            </p>
        </form>

        <div v-if="loading" class="text-center py-8" role="status">
            <i class="pi pi-spin pi-spinner mr-2" aria-hidden="true"></i>
            게시글을 불러오는 중입니다.
            <p class="text-muted-color text-sm mt-2">
                오래 걸리면 인터넷 연결을 확인해 주세요.
            </p>
        </div>

        <div v-else-if="listError" class="text-center py-8">
            <p role="alert" class="text-red-500 mb-4">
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

        <div
            v-else-if="posts.length === 0"
            class="text-center py-10 text-muted-color"
        >
            아직 게시글이 없습니다. 첫 여행 정보를 공유해 보세요.
        </div>

        <section v-else aria-label="게시글 목록">
            <div class="flex flex-wrap items-center gap-3 mb-4">
                <span aria-live="polite">투표 후보 {{ candidates.length }} / {{ MAX_CANDIDATES }}</span>
                <Button
                    type="button"
                    :label="`최근 ${MAX_CANDIDATES}개 선택`"
                    severity="secondary"
                    outlined
                    :disabled="!recentIds.length"
                    @click="candidateIds = [...recentIds]"
                />
                <Button
                    type="button"
                    label="전체 선택 해제"
                    severity="secondary"
                    text
                    :disabled="!candidateIds.length"
                    @click="candidateIds = []"
                />
                <Button type="button" label="선택한 글로 투표 만들기"
                    :disabled="candidates.length < 2" @click="emit('candidate-poll', candidates)" />
            </div>
            <p class="text-sm text-muted-color mb-4">
                최근 게시글을 최대 50개까지 표시합니다.
            </p>

            <div class="flex flex-col gap-4">
                <article
                    v-for="post in posts"
                    :key="post.id"
                    class="border border-surface rounded-xl p-5"
                >
                    <div class="flex flex-wrap items-center gap-3 mb-3">
                        <span v-if="pinnedPostId === post.id" class="font-semibold text-primary">
                            <i class="pi pi-megaphone" aria-hidden="true"></i> 공지
                        </span>
                        <Button
                            v-else-if="isOwner"
                            type="button"
                            :label="pinnedPostId ? '이 글로 공지 교체' : '공지로 고정'"
                            icon="pi pi-megaphone"
                            severity="secondary"
                            size="small"
                            outlined
                            :disabled="changingNotice || post.pending"
                            @click="emit('pin', post.id)"
                        />
                        <span class="font-semibold text-primary">
                            {{ POST_CATEGORIES[post.category] ?? '기타' }}
                        </span>

                        <span class="text-sm text-muted-color">
                            {{ post.createdBy === currentUid ? '내가 작성' : '참여자가 작성' }}
                        </span>

                        <span class="text-sm text-muted-color">
                            {{ post.pending ? '저장 중' : formatCreatedAt(post.createdAt) }}
                        </span>
                    </div>

                    <label class="flex items-center gap-2 mb-2">
                        <input v-model="candidateIds" type="checkbox" :value="post.id"
                            :disabled="post.pending || (candidateIds.length >= MAX_CANDIDATES && !candidateIds.includes(post.id))" />
                        투표 후보로 선택
                    </label>
                    <h3 class="text-lg font-semibold break-words">
                        {{ post.title }}
                    </h3>

                    <RoomContent class="mt-3" :text="post.content" :photo="post.photo" />

                    <Button
                        v-if="['place', 'food'].includes(post.category)"
                        type="button"
                        label="일정에 추가"
                        icon="pi pi-calendar-plus"
                        outlined
                        class="mt-3"
                        :disabled="post.pending"
                        @click="emit('schedule-post', post)"
                    />

                    <div
                        v-if="post.createdBy === currentUid"
                        class="flex justify-end gap-2 mt-4"
>
                        <Button
                            type="button"
                            label="수정"
                            icon="pi pi-pencil"
                            severity="secondary"
                            outlined
                            :disabled="saving || post.pending"
                            @click="postActions.open('edit', post)"
                        />
                        <Button
                            type="button"
                            label="삭제"
                            icon="pi pi-trash"
                            severity="danger"
                            outlined
                            :disabled="saving || post.pending"
                            @click="postActions.open('delete', post)"
                        />
                    </div>
                    <PostComments
                        v-if="!post.pending || post.createdAt"
                        :room-id="roomId"
                        :post-id="post.id"
                        :current-uid="currentUid"
                    />
                </article>
            </div>
        </section>
        <PostActions
            ref="postActions"
            :room-id="roomId"
            @completed="onPostCompleted"
        />
    </div>
</template>
