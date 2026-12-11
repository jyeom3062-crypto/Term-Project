<script setup>
import SourcePostDialog from './SourcePostDialog.vue';
import { computed, ref, watch } from 'vue';
import { countChoices, leadingChoices } from '@/utils/pollResults.mjs';
import {
    castVote,
    closePoll,
    pollErrorMessage,
    subscribeVotes
} from '@/services/pollService';

const emit = defineEmits(['schedule-poll', 'show-schedule']);
const props = defineProps({
    linked: Boolean,
    roomId: { type: String, required: true },
    currentUid: { type: String, required: true },
    poll: { type: Object, required: true }
});

const viewedPostId = ref(null);
const votes = ref([]);
const loading = ref(true);
const listError = ref('');
const retryCount = ref(0);
const busy = ref(false);
const actionError = ref('');
const successMessage = ref('');

const myChoice = computed(() =>
    votes.value.find((vote) => vote.id === props.currentUid)?.choice
);

const counts = computed(() => countChoices(props.poll.options, votes.value));

const leaders = computed(() => leadingChoices(counts.value));

const totalVotes = computed(() =>
    counts.value.reduce((total, count) => total + count, 0)
);

watch(
    [
        () => props.roomId,
        () => props.poll.id,
        () => props.currentUid,
        retryCount
    ],
    ([roomId, pollId], oldValues, onCleanup) => {
        votes.value = [];
        loading.value = true;
        listError.value = '';
        actionError.value = '';
        successMessage.value = '';

        let active = true;

        const unsubscribe = subscribeVotes(
            roomId,
            pollId,
            (result) => {
                if (!active) return;
                votes.value = result;
                loading.value = false;
                listError.value = '';
            },
            (error) => {
                if (!active) return;
                votes.value = [];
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

async function vote(choice) {
    if (
        busy.value ||
        loading.value ||
        listError.value ||
        props.poll.status !== 'open' ||
        myChoice.value === choice
    ) {
        return;
    }

    busy.value = true;
    actionError.value = '';
    successMessage.value = '';

    try {
        await castVote(props.roomId, props.poll.id, choice);
        successMessage.value = '선택을 저장했습니다.';
    } catch (error) {
        actionError.value = pollErrorMessage(error);
    } finally {
        busy.value = false;
    }
}

async function finishPoll() {
    if (busy.value || props.poll.status !== 'open') return;

    const confirmed = window.confirm(
        '투표를 마감할까요? 마감 후에는 참여하거나 선택을 변경할 수 없습니다.'
    );

    if (!confirmed) return;

    busy.value = true;
    actionError.value = '';
    successMessage.value = '';

    try {
        await closePoll(props.roomId, props.poll.id);
        successMessage.value = '투표를 마감했습니다.';
    } catch (error) {
        actionError.value = pollErrorMessage(error);
    } finally {
        busy.value = false;
    }
}
</script>

<template>
    <article class="border border-surface rounded-xl p-5">
        <div class="flex flex-wrap items-center gap-3 mb-3">
            <span class="font-semibold text-primary">
                {{ poll.status === 'open' ? '진행 중' : '마감' }}
            </span>
            <span class="text-sm text-muted-color">
                {{ poll.createdBy === currentUid ? '내가 만든 투표' : '참여자가 만든 투표' }}
            </span>
        </div>

        <h3 class="text-lg font-semibold break-words mb-4">
            {{ poll.question }}
        </h3>

        <p v-if="loading" role="status" class="text-muted-color">
            결과를 불러오는 중입니다. 오래 걸리면 연결 상태를 확인해 주세요.
        </p>

        <div v-else-if="listError">
            <p role="alert" class="text-red-500 mb-3">{{ listError }}</p>
            <Button
                type="button"
                label="다시 시도"
                severity="secondary"
                @click="retryCount += 1"
            />
        </div>

        <div v-else>
            <p class="text-sm text-muted-color mb-3">
                총 {{ totalVotes }}명 참여 · 계정당 한 표
            </p>

            <div class="flex flex-col gap-3">
                <div v-for="(option, index) in poll.options" :key="index">
                    <button
                        type="button"
                        class="w-full rounded-lg border p-4 text-left disabled:cursor-default"
                        :class="myChoice === index ? 'border-primary' : 'border-surface'"
                        :aria-pressed="myChoice === index"
                        :disabled="busy || poll.status !== 'open' || myChoice === index"
                        @click="vote(index)"
                    >
                        <span class="block break-words font-medium">
                            {{ option }}
                            <span v-if="myChoice === index" class="text-primary ml-2">
                                ✓ 내 선택
                            </span>
                        </span>

                        <span class="block text-sm text-muted-color mt-2">
                            {{ counts[index] }}표
                            · {{ totalVotes ? Math.round(counts[index] / totalVotes * 100) : 0 }}%
                        </span>
                    </button>
                    <Button v-if="poll.sourcePostIds" type="button" label="추천 글과 댓글 보기"
                        text @click="viewedPostId = poll.sourcePostIds[index]" />
                </div>
            </div>

            <p class="text-sm text-muted-color mt-3">
                {{
                    poll.status === 'open'
                        ? '선택지를 누르면 저장됩니다. 마감 전에는 다른 선택지로 바꿀 수 있습니다.'
                        : '마감된 투표입니다.'
                }}
            </p>
        </div>

        <div v-if="poll.status === 'closed' && !poll.pending" class="mt-4">
            <Button v-if="linked" label="확정 일정 보기" @click="emit('show-schedule')" />
            <template v-else-if="!loading && !listError">
                <p v-if="leaders.length > 1">동률입니다. 일정으로 확정할 선택지를 골라 주세요.</p>
                <p v-else-if="!leaders.length">참여한 표가 없어 확정할 결과가 없습니다.</p>
                <Button v-for="index in leaders" :key="index" outlined class="mr-2 mt-2"
                    :label="poll.options[index] + ' 일정으로 확정'"
                    @click="emit('schedule-poll', { poll, index })" />
            </template>
        </div>

        <Button
            v-if="poll.createdBy === currentUid && poll.status === 'open'"
            type="button"
            label="투표 마감"
            severity="secondary"
            outlined
            class="mt-4"
            :disabled="busy"
            @click="finishPoll"
        />

        <p v-if="busy" role="status" class="text-muted-color mt-3">
            처리 중입니다. 오래 걸리면 인터넷 연결을 확인해 주세요.
        </p>
        <p v-if="actionError" role="alert" class="text-red-500 mt-3">
            {{ actionError }}
        </p>
        <p v-if="successMessage" role="status" class="text-primary mt-3">
            {{ successMessage }}
        </p>
        <SourcePostDialog v-if="viewedPostId" :key="viewedPostId" :room-id="roomId"
            :post-id="viewedPostId" :current-uid="currentUid" @close="viewedPostId = null" />
    </article>
</template>