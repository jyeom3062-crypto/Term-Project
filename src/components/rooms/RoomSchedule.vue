<script setup>
import PhotoTextArea from './PhotoTextArea.vue';
import ScheduleTimeFields from './ScheduleTimeFields.vue';
import { timeLabel } from '@/utils/travelTime.mjs';
import RoomContent from './RoomContent.vue';
import {
    createSchedule,
    subscribeSchedules
} from '@/services/scheduleService';
import { computed, reactive, ref, watch } from 'vue';
import { byTravelTime, byNewest } from '@/utils/scheduleOrder.mjs';
import SourcePostDialog from './SourcePostDialog.vue';
import { scheduleDates, schedulesForDate, mapSearchUrl } from '@/utils/scheduleView.mjs';
import ScheduleActions from '@/components/rooms/ScheduleActions.vue';

const orderStrategies = { travel: byTravelTime, newest: byNewest };

const props = defineProps({
    destination: { type: String, required: true },
    roomId: {
        type: String,
        required: true
    }
});

const emit = defineEmits(['linked-polls']);
const schedules = ref([]);
watch(schedules, rows => {
    emit('linked-polls', new Set(rows.map(row => row.sourcePollId).filter(Boolean)));
});
const order = ref('travel');
const selectedDate = ref('');
const dates = computed(() => scheduleDates(schedules.value));

watch(dates, available => {
    if (!available.includes(selectedDate.value)) selectedDate.value = '';
});
const orderedSchedules = computed(() =>
    schedulesForDate(schedules.value, selectedDate.value, orderStrategies[order.value])
);
const sourcePoll = ref(null);
const sourcePost = ref(null);
const viewedPostId = ref(null);
const scheduleActions = ref(null);
const loading = ref(true);
const listError = ref('');
const retryCount = ref(0);

const processingPhoto = ref(false);
const saving = ref(false);
const saveError = ref('');
const successMessage = ref('');

const form = reactive({
    title: '',
    date: '',
    time: '',
    endTime: '',
    place: '',
    photo: '',
    note: ''
});

watch(
    [() => props.roomId, retryCount],
    ([roomId], oldValues, onCleanup) => {
        schedules.value = [];
        loading.value = true;
        listError.value = '';

        let active = true;

        const unsubscribe = subscribeSchedules(
            roomId,
            (result) => {
                if (!active) return;

                schedules.value = result;
                loading.value = false;
                listError.value = '';
            },
            (error) => {
                if (!active) return;

                schedules.value = [];
                loading.value = false;

                listError.value = error.code === 'permission-denied'
                    ? '일정을 조회할 권한이 없습니다. 방 참여 여부와 Firestore 규칙을 확인해 주세요.'
                    : '일정을 불러오지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.';

                console.error('일정 조회 실패:', error.code);
            }
        );

        onCleanup(() => {
            active = false;
            unsubscribe();
        });
    },
    { immediate: true }
);

function startDraft(title, post, candidate) {
    if (processingPhoto.value) {
        window.alert('사진 압축이 끝난 후 다시 시도해 주세요.');
        return false;
    }
    if (saving.value) {
        window.alert('일정을 저장한 후 다시 시도해 주세요.');
        return false;
    }
    if ((form.title || form.time || form.endTime || form.place || form.note || form.photo || sourcePost.value || sourcePoll.value)
        && !window.confirm('작성 중인 일정을 새 내용으로 교체할까요?')) return false;

    form.title = title.slice(0, 80).replace(/[\uD800-\uDBFF]$/, '').trimEnd();
    form.time = '';
    form.endTime = '';
    form.place = '';
    form.note = '';
    form.photo = '';
    sourcePost.value = post;
    sourcePoll.value = candidate;
    saveError.value = '';
    successMessage.value = '';
    return true;
}

function startFromPost(post) {
    return startDraft(post.title, post, null);
}

function startFromPoll(candidate) {
    return startDraft(candidate.poll.options[candidate.index], null, candidate);
}

function revealSchedule(id) {
    const target = schedules.value.find(row => row.id === id);
    if (selectedDate.value && target) selectedDate.value = target.date;
}

defineExpose({ startFromPost, startFromPoll, revealSchedule, schedules, loading, listError });

async function submitSchedule() {
    if (saving.value || processingPhoto.value) return;

    saving.value = true;
    saveError.value = '';
    successMessage.value = '';

    try {
        await createSchedule(props.roomId, {
            ...form, sourcePostId: sourcePost.value?.id,
            sourcePollId: sourcePoll.value?.poll.id,
            sourceChoice: sourcePoll.value?.index
        });
        sourcePost.value = null;
        sourcePoll.value = null;

        // 같은 날짜에 연속해서 일정을 추가하기 편하도록 날짜는 유지한다.
        form.title = '';
        form.time = '';
        form.endTime = '';
        form.place = '';
        form.note = '';
        form.photo = '';

        successMessage.value = '일정을 저장했습니다.';
    } catch (error) {
        if (error.code === 'schedule/already-linked') {
            saveError.value = error.message;
        } else if (error.code === 'permission-denied') {
            saveError.value =
                '일정을 저장할 권한이 없습니다. 방 참여 여부와 Firestore 규칙을 확인해 주세요.';
        } else if (error.code) {
            saveError.value =
                '저장하지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.';
        } else {
            saveError.value = error.message;
        }

        console.error('일정 저장 실패:', error.code ?? error.message);
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <div class="pt-4">
        <div class="mb-6">
            <h2 class="text-xl font-semibold mb-2">여행 일정표</h2>
            <p class="text-muted-color">
                참여자 모두 일정을 추가할 수 있어요.
            </p>
        </div>

        <form
            class="border border-surface rounded-xl p-5 mb-6"
            @submit.prevent="submitSchedule"
        >
            <h3 class="font-semibold mb-4">일정 추가</h3>

            <fieldset :disabled="saving" class="border-0 p-0 m-0 min-w-0">
                <p v-if="sourcePoll" class="mb-3">
                    {{ sourcePoll.poll.question }} · {{ sourcePoll.poll.options[sourcePoll.index] }}
                    <Button type="button" label="연결 해제" text @click="sourcePoll = null" />
                </p>
                <p v-if="sourcePost" class="mb-3">
                    원문 게시글 · {{ sourcePost.title }}
                    <Button type="button" label="연결 해제" text @click="sourcePost = null" />
                </p>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="md:col-span-2">
                        <label for="schedule-title" class="block mb-2">
                            일정 제목 *
                        </label>
                        <InputText
                            id="schedule-title"
                            v-model="form.title"
                            class="w-full"
                            placeholder="예: 센소지 둘러보기"
                            maxlength="80"
                            required
                        />
                    </div>

                    <div>
                        <label for="schedule-date" class="block mb-2">
                            날짜 *
                        </label>
                        <input
                            id="schedule-date"
                            v-model="form.date"
                            type="date"
                            min="1000-01-01"
                            max="9999-12-31"
                            class="w-full rounded-md border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2"
                            required
                        />
                    </div>

                    <ScheduleTimeFields creating v-model:time="form.time" v-model:end-time="form.endTime" />

                    <div class="md:col-span-2">
                        <label for="schedule-place" class="block mb-2">
                            장소
                        </label>
                        <InputText
                            id="schedule-place"
                            v-model="form.place"
                            class="w-full"
                            placeholder="예: 아사쿠사 센소지"
                            maxlength="100"
                        />
                    </div>

                    <div class="md:col-span-2">
                        <label for="schedule-note" class="block mb-2">
                            메모
                        </label>
                        <PhotoTextArea optional
                            v-model:photo="form.photo"
                            v-model:processing="processingPhoto"
                            :disabled="saving"
                            id="schedule-note"
                            v-model="form.note"
                            rows="3"
                            maxlength="1000"
                            placeholder="이동 방법이나 준비할 내용을 적어 주세요."
                            class="w-full rounded-md border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2"
                        />
                    </div>
                </div>

                <div class="mt-4">
                    <Button
                        type="submit"
                        label="일정 저장"
                        icon="pi pi-plus"
                        :loading="saving"
                        :disabled="saving || processingPhoto || loading || !!listError"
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
            일정을 불러오는 중입니다.
            <p class="text-muted-color text-sm mt-2">
                오래 걸리면 인터넷 연결을 확인해 주세요.
            </p>
        </div>

        <div v-else-if="listError" class="text-center py-8">
            <p role="alert" class="text-red-500 mb-4">
                {{ listError }}
            </p>
            <Button
                label="다시 시도"
                icon="pi pi-refresh"
                severity="secondary"
                @click="retryCount += 1"
            />
        </div>

        <div
            v-else-if="schedules.length === 0"
            class="text-center py-10 text-muted-color"
        >
            아직 등록된 일정이 없습니다. 첫 일정을 추가해 보세요.
        </div>

        <div v-else class="flex flex-wrap items-center gap-2 mb-4">
            <label for="schedule-filter-date">날짜</label>
            <select
                id="schedule-filter-date"
                v-model="selectedDate"
                class="rounded-md border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2"
            >
                <option value="">전체 날짜</option>
                <option v-for="date in dates" :key="date" :value="date">{{ date }}</option>
            </select>
            <label for="schedule-order">정렬</label>
            <select
                id="schedule-order"
                v-model="order"
                class="rounded-md border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2"
            >
                <option value="travel">여행 날짜·시간순</option>
                <option value="newest">최근 등록순</option>
            </select>
        </div>

        <ol v-if="!loading && !listError && schedules.length" class="list-none p-0 m-0 flex flex-col gap-4">
            <li
                v-for="schedule in orderedSchedules"
                :key="schedule.id"
                :id="'schedule-' + schedule.id"
                tabindex="-1"
                class="border border-surface rounded-xl p-5"
            >
                <div class="flex flex-wrap items-center gap-3 mb-3">
                    <span class="font-semibold text-primary">
                        {{ schedule.date }} · {{ timeLabel(schedule) }}
                    </span>
                    <span
                        v-if="schedule.pending"
                        class="text-sm text-muted-color"
                    >
                        저장 중
                    </span>
                </div>

                <h3 class="text-lg font-semibold break-words">
                    {{ schedule.title }}
                </h3>

                <p
                    v-if="schedule.place"
                    class="text-muted-color mt-2 break-words"
                >
                    <i class="pi pi-map-marker mr-2" aria-hidden="true"></i>
                    {{ schedule.place }}
                    <a v-if="schedule.place.trim()" :href="mapSearchUrl(destination, schedule.place)"
                        target="_blank" rel="noopener noreferrer" class="ml-2 text-primary underline"
                        :aria-label="schedule.place + ' 지도에서 보기 (새 탭)'">
                        지도에서 보기
                    </a>
                </p>

                <RoomContent v-if="schedule.note || schedule.photo" :photo="schedule.photo" class="mt-3" :text="schedule.note" />
                <Button
                    v-if="schedule.sourcePostId"
                    label="원문 게시글 보기"
                    type="button"
                    text
                    @click="viewedPostId = schedule.sourcePostId"
                />
                <div class="flex justify-end gap-2 mt-4">
                    <Button
                        type="button"
                        label="수정"
                        icon="pi pi-pencil"
                        severity="secondary"
                        outlined
                        :disabled="saving || schedule.pending"
                        @click="scheduleActions.open('edit', schedule)"
                    />
                    <Button
                        type="button"
                        label="삭제"
                        icon="pi pi-trash"
                        severity="danger"
                        outlined
                        :disabled="saving || schedule.pending"
                        @click="scheduleActions.open('delete', schedule)"
                    />
                </div>    
            </li>
        </ol>
        <SourcePostDialog
            v-if="viewedPostId"
            :room-id="roomId"
            :post-id="viewedPostId"
            @close="viewedPostId = null"
        />
        <ScheduleActions
            ref="scheduleActions"
            :room-id="roomId"
            @completed="successMessage = $event"
        />
    </div>
</template>