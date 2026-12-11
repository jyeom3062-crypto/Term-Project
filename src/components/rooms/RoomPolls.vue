<script setup>
import { reactive, ref, watch } from 'vue';
import { candidateLabel } from '@/utils/candidatePoll.mjs';
import PollCard from '@/components/rooms/PollCard.vue';
import {
    createPoll,
    pollErrorMessage,
    subscribePolls
} from '@/services/pollService';

const emit = defineEmits(['schedule-poll', 'show-schedule']);
const props = defineProps({
    linkedPollIds: { type: Set, required: true },
    roomId: { type: String, required: true },
    currentUid: { type: String, required: true }
});

const polls = ref([]);
const loading = ref(true);
const listError = ref('');
const retryCount = ref(0);
const saving = ref(false);
const saveError = ref('');
const successMessage = ref('');

const form = reactive({
    question: '',
    options: ['', '']
});

const sourcePostIds = ref(null);

function startFromPosts(posts) {
    if (saving.value) {
        window.alert('투표를 저장한 후 다시 시도해 주세요.');
        return false;
    }
    if ((form.question || form.options.some(Boolean)) &&
        !window.confirm('작성 중인 투표를 선택한 후보로 교체할까요?')) return false;
    form.question = '';
    form.options = posts.map(post => candidateLabel(post.title));
    sourcePostIds.value = posts.map(post => post.id);
    saveError.value = '';
    successMessage.value = '';
    return true;
}

function resetDraft() {
    form.question = '';
    form.options = ['', ''];
    sourcePostIds.value = null;
    saveError.value = '';
}

defineExpose({ startFromPosts });

const inputClass =
    'w-full rounded-md border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2';

watch(
    [() => props.roomId, () => props.currentUid, retryCount],
    ([roomId], oldValues, onCleanup) => {
        polls.value = [];
        loading.value = true;
        listError.value = '';

        let active = true;

        const unsubscribe = subscribePolls(
            roomId,
            (result) => {
                if (!active) return;
                polls.value = result;
                loading.value = false;
                listError.value = '';
            },
            (error) => {
                if (!active) return;
                polls.value = [];
                loading.value = false;
                listError.value = pollErrorMessage(error);
            }
        );

        onCleanup(() => {
            active = false;
            unsubscribe();
        });
    },
    { immediate: true }
);

async function submitPoll() {
    if (saving.value || loading.value || listError.value) return;

    saving.value = true;
    saveError.value = '';
    successMessage.value = '';

    try {
        await createPoll(props.roomId, {
            question: form.question,
            options: [...form.options],
            sourcePostIds: sourcePostIds.value
        });

        resetDraft();
        successMessage.value = '투표를 만들었습니다.';
    } catch (error) {
        saveError.value = pollErrorMessage(error);
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <div class="pt-4">
        <h2 class="text-xl font-semibold mb-2">함께 결정하기</h2>
        <p class="text-muted-color mb-6">
            방문할 장소나 식당을 투표로 정해 보세요.
            생성 후에는 질문과 선택지를 수정할 수 없습니다.
        </p>

        <form
            class="border border-surface rounded-xl p-5 mb-6"
            @submit.prevent="submitPoll"
        >
            <h3 class="font-semibold mb-4">투표 만들기</h3>

            <p v-if="sourcePostIds" class="mb-3">
                후보 글 {{ sourcePostIds.length }}개가 연결됐습니다. 선택지 이름은 수정할 수 있어요.
                <Button label="후보 투표 취소" type="button" text :disabled="saving" @click="resetDraft" />
            </p>
            <fieldset :disabled="saving" class="border-0 p-0 m-0 min-w-0">
                <label for="poll-question" class="block mb-2">질문 *</label>
                <input
                    id="poll-question"
                    v-model="form.question"
                    :class="inputClass"
                    maxlength="120"
                    placeholder="예: 둘째 날 점심은 어디서 먹을까?"
                    required
                />

                <div class="flex flex-col gap-3 mt-4">
                    <div v-for="(option, index) in form.options" :key="index">
                        <label :for="`poll-option-${index}`" class="block mb-2">
                            선택지 {{ index + 1 }} *
                        </label>
                        <div class="flex items-center gap-2">
                            <input
                                :id="`poll-option-${index}`"
                                v-model="form.options[index]"
                                :class="inputClass"
                                maxlength="80"
                                required
                            />
                            <Button
                                type="button"
                                v-if="!sourcePostIds"
                                label="삭제"
                                severity="secondary"
                                :disabled="form.options.length <= 2"
                                @click="form.options.splice(index, 1)"
                            />
                        </div>
                    </div>
                </div>

                <div class="flex flex-wrap gap-3 mt-4">
                    <Button
                        type="button"
                        v-if="!sourcePostIds"
                        label="선택지 추가"
                        icon="pi pi-plus"
                        severity="secondary"
                        outlined
                        :disabled="form.options.length >= 5"
                        @click="form.options.push('')"
                    />
                    <Button
                        type="submit"
                        label="투표 만들기"
                        :loading="saving"
                        :disabled="saving || loading || !!listError"
                    />
                </div>
            </fieldset>

            <p v-if="saving" role="status" class="text-muted-color mt-3">
                저장 중입니다. 오래 걸리면 인터넷 연결을 확인해 주세요.
            </p>
            <p v-if="saveError" role="alert" class="text-red-500 mt-3">
                {{ saveError }}
            </p>
            <p v-if="successMessage" role="status" class="text-primary mt-3">
                {{ successMessage }}
            </p>
        </form>

        <p v-if="loading" role="status" class="text-center py-8 text-muted-color">
            투표를 불러오는 중입니다. 오래 걸리면 연결 상태를 확인해 주세요.
        </p>

        <div v-else-if="listError" class="text-center py-8">
            <p role="alert" class="text-red-500 mb-3">{{ listError }}</p>
            <Button
                type="button"
                label="다시 시도"
                severity="secondary"
                @click="retryCount += 1"
            />
        </div>

        <p v-else-if="polls.length === 0" class="text-center py-8 text-muted-color">
            아직 투표가 없습니다. 첫 투표를 만들어 보세요.
        </p>

        <section v-else aria-label="투표 목록">
            <p class="text-sm text-muted-color mb-4">
                최근 투표 20개를 표시합니다.
                익명 투표가 아니며, 투표 기록은 방 참여자가 조회할 수 있습니다.
            </p>

            <div class="flex flex-col gap-4">
                <PollCard
                    v-for="poll in polls"
                    :key="`${poll.id}:${currentUid}`"
                    :room-id="roomId"
                    :current-uid="currentUid"
                    :poll="poll"
                    :linked="linkedPollIds.has(poll.id)"
                    @schedule-poll="emit('schedule-poll', $event)"
                    @show-schedule="emit('show-schedule', poll.id)"
                />
            </div>
        </section>
    </div>
</template>