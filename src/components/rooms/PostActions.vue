<script setup>
import PhotoTextArea from './PhotoTextArea.vue';
import { reactive, ref } from 'vue';
import { PostEditor } from '@/commands/roomEditor.mjs';
import {
    POST_CATEGORIES,
    updatePost,
    deletePost
} from '@/services/postService';

const processingPhoto = ref(false);
const props = defineProps({
    roomId: {
        type: String,
        required: true
    }
});

const editor = new PostEditor(updatePost, deletePost);

const emit = defineEmits(['completed']);

const visible = ref(false);
const mode = ref('edit');
const target = ref(null);
const busy = ref(false);
const blocked = ref(false);
const errorMessage = ref('');

const form = reactive({
    category: 'other',
    title: '',
    photo: '',
    content: ''
});

const inputClass =
    'w-full rounded-md border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2';

function open(action, post) {
    if (busy.value || visible.value || post.pending) return;

    mode.value = action;

    // 수정창을 열었던 시점의 버전을 보관한다.
    target.value = {
        id: post.id,
        title: post.title,
        version: post.version ?? 0
    };

    Object.assign(form, {
        category: post.category,
        title: post.title,
        photo: post.photo ?? '',
        content: post.content
    });

    blocked.value = false;
    errorMessage.value = '';
    visible.value = true;
}

async function submit() {
    if (processingPhoto.value || busy.value || blocked.value || !target.value) return;

    busy.value = true;
    errorMessage.value = '';

    try {
        await editor.submit(mode.value, props.roomId, target.value, form);

        visible.value = false;

        emit(
            'completed',
            mode.value === 'edit'
                ? '게시글을 수정했습니다.'
                : '게시글을 삭제했습니다.'
        );
    } catch (error) {
        if (
            error.code === 'post/conflict'
            || error.code === 'post/deleted'
            || error.code === 'post/forbidden'
        ) {
            blocked.value = true;
            errorMessage.value = error.message;
        } else if (error.code === 'permission-denied') {
            errorMessage.value =
                '처리 권한이 없습니다. 작성자 계정과 방 참여 상태를 확인해 주세요.';
        } else if (error.code) {
            errorMessage.value =
                '처리하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.';
        } else {
            errorMessage.value = error.message;
        }

        console.error('게시글 처리 실패:', error.code ?? error.message);
    } finally {
        busy.value = false;
    }
}

defineExpose({ open });
</script>

<template>
    <Dialog
        v-model:visible="visible"
        :header="mode === 'edit' ? '게시글 수정' : '게시글 삭제'"
        modal
        :closable="!busy"
        :close-on-escape="!busy"
        :dismissable-mask="false"
        :style="{ width: '38rem', maxWidth: '95vw' }"
    >
        <form @submit.prevent="submit">
            <fieldset :disabled="busy" class="border-0 p-0 m-0 min-w-0">
                <div v-if="mode === 'edit'" class="flex flex-col gap-4">
                    <div>
                        <label for="edit-post-category" class="block mb-2">
                            분류
                        </label>
                        <select
                            id="edit-post-category"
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
                        <label for="edit-post-title" class="block mb-2">
                            제목 *
                        </label>
                        <InputText
                            id="edit-post-title"
                            v-model="form.title"
                            class="w-full"
                            maxlength="100"
                            required
                        />
                    </div>

                    <div>
                        <label for="edit-post-content" class="block mb-2">
                            내용 또는 사진 *
                        </label>
                        <PhotoTextArea
                            v-model:photo="form.photo"
                            v-model:processing="processingPhoto"
                            id="edit-post-content"
                            v-model="form.content"
                            rows="8"
                            maxlength="5000"
                            :class="inputClass"
                        />
                        <p class="text-sm text-muted-color text-right mt-1">
                            {{ form.content.length }} / 5,000
                        </p>
                    </div>
                </div>

                <div v-else>
                    <p class="font-semibold break-words mb-3">
                        {{ target?.title }}
                    </p>
                    <p>이 게시글을 삭제할까요? 삭제하면 되돌릴 수 없습니다.</p>
                </div>
            </fieldset>

            <p v-if="busy" role="status" class="text-muted-color mt-4">
                처리 중입니다.
            </p>

            <p v-if="errorMessage" role="alert" class="text-red-500 mt-4">
                {{ errorMessage }}
            </p>

            <p v-if="blocked" class="text-muted-color text-sm mt-3">
                <template v-if="mode === 'edit'">
                    작성한 내용은 이 창에 남아 있습니다.
                    필요한 내용을 복사한 뒤 창을 닫고 최신 목록을 확인해 주세요.
                </template>
                <template v-else>
                    창을 닫고 최신 목록을 확인해 주세요.
                </template>
            </p>

            <div class="flex justify-end gap-3 mt-6">
                <Button
                    type="button"
                    label="취소"
                    severity="secondary"
                    outlined
                    :disabled="busy"
                    @click="visible = false"
                />
                <Button
                    type="submit"
                    :label="mode === 'edit' ? '수정 저장' : '삭제'"
                    :severity="mode === 'edit' ? 'primary' : 'danger'"
                    :loading="busy"
                    :disabled="processingPhoto || busy || blocked"
                />
            </div>
        </form>
    </Dialog>
</template>