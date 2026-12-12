<script setup>
import { computed, ref, watch } from 'vue';
import RoomContent from './RoomContent.vue';
import { bookingTypes, emptyBooking, sortedBookings } from '@/utils/bookings.mjs';
import { changeBooking, createBooking, subscribeBookings } from '@/services/bookingService';

const props = defineProps({
    roomId: { type: String, required: true },
    currentUid: { type: String, required: true },
    isOwner: Boolean
});

const rows = ref([]);
const groups = computed(() => Object.entries(bookingTypes).map(([kind, type]) => ({
    ...type, kind, items: sortedBookings(rows.value.filter(row => row.kind === kind))
})));
const retry = ref(0);
const loading = ref(true);
const listError = ref('');
const original = ref(null);
const draft = ref(emptyBooking('transport'));
const type = computed(() => bookingTypes[draft.value.kind]);
const mode = ref('');
const saving = ref(false);
const error = ref('');
const field = 'mt-1 block w-full min-w-0 rounded-lg border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2';

function message(e) {
    if (e.code === 'permission-denied') return '방 참여 여부와 교통·숙소 권한을 확인해 주세요.';
    return e.code ? '연결 상태를 확인하고 다시 시도해 주세요.' : e.message;
}

watch(retry, (_, previous, onCleanup) => {
    loading.value = true;
    listError.value = '';
    onCleanup(subscribeBookings(props.roomId, items => {
        loading.value = false;
        rows.value = items;
    }, e => {
        rows.value = [];
        loading.value = false;
        mode.value = '';
        listError.value = message(e);
    }));
}, { immediate: true });

function open(kind, row = null, action = 'edit') {
    original.value = row;
    draft.value = row ? { ...row } : emptyBooking(kind);
    mode.value = action;
    error.value = '';
}

async function save() {
    if (saving.value || !mode.value) return;
    saving.value = true;
    error.value = '';
    try {
        if (!original.value) await createBooking(props.roomId, draft.value);
        else await changeBooking(props.roomId, original.value, mode.value === 'delete' ? null : draft.value);
        mode.value = '';
    } catch (e) {
        error.value = message(e);
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <section class="pt-4" aria-label="교통·숙소">
        <h2 class="text-xl font-semibold mb-2">교통·숙소</h2>
        <p class="text-muted-color mb-5">방 참여자 모두가 볼 수 있어요. 출발일과 체크인 날짜가 빠른 순서로 표시해요.</p>
        <p v-if="loading" role="status">교통·숙소 정보를 불러오는 중입니다.</p>
        <div v-else-if="listError">
            <p role="alert" class="text-red-500 mb-3">{{ listError }}</p>
            <Button label="다시 시도" @click="retry++" />
        </div>
        <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section v-for="group in groups" :key="group.kind" class="min-w-0">
                <div class="flex items-center justify-between mb-3">
                    <h3 class="text-lg font-semibold">
                        <i :class="group.icon" class="mr-2 text-primary" aria-hidden="true"></i>{{ group.label }} · {{ group.items.length }}
                    </h3>
                    <Button icon="pi pi-plus" size="small" :label="group.label + ' 추가'" @click="open(group.kind)" />
                </div>
                <p v-if="!group.items.length" class="rounded-xl border border-dashed border-surface text-center p-6 text-muted-color">
                    {{ group.kind === 'transport' ? '항공편이나 기차 등 이동 정보를 추가해 보세요.' : '숙소 주소와 체크인 정보를 추가해 보세요.' }}
                </p>
                <article v-for="item in group.items" :key="item.id" class="rounded-xl border border-surface p-4 mb-4 [overflow-wrap:anywhere]">
                    <div class="flex items-center mb-3 gap-1">
                        <h4 class="flex-1 min-w-0 font-semibold text-lg">{{ item.name }}</h4>
                        <template v-if="isOwner || item.createdBy === currentUid">
                            <Button icon="pi pi-pencil" text rounded severity="secondary" :aria-label="item.name + ' 수정'"
                                @click="open(group.kind, item)" />
                            <Button icon="pi pi-trash" text rounded severity="danger" :aria-label="item.name + ' 삭제'"
                                @click="open(group.kind, item, 'delete')" />
                        </template>
                    </div>
                    <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
                        <template v-for="key in ['start', 'end']" :key="key">
                            <dt class="text-primary font-semibold">{{ group[key] }}</dt>
                            <dd class="min-w-0">
                                <div v-if="item.kind === 'transport'">{{ key === 'start' ? item.origin : item.destination }}</div>
                                <span class="tabular-nums">{{ item[key + 'Date'] || item[key + 'Time'] ? item[key + 'Date'] + ' ' + item[key + 'Time'] : '일시 미정' }}</span>
                            </dd>
                        </template>
                        <template v-if="item.address">
                            <dt class="text-muted-color">주소</dt>
                            <dd><RoomContent :text="item.address" /></dd>
                        </template>
                        <template v-if="item.reference">
                            <dt class="text-muted-color">예약번호</dt>
                            <dd>{{ item.reference }}</dd>
                        </template>
                    </dl>
                    <RoomContent v-if="item.note" :text="item.note" class="border-t border-surface pt-3 mt-3" />
                </article>
            </section>
        </div>

        <Dialog :visible="!!mode" modal :closable="!saving" :close-on-escape="!saving"
            :header="type.label + ' 정보 ' + (mode === 'delete' ? '삭제' : original ? '수정' : '추가')"
            :style="{ width: '38rem', maxWidth: '94vw' }" @update:visible="mode = ''">
            <form @submit.prevent="save">
                <p v-if="mode === 'delete'" class="break-all">‘{{ draft.name }}’ 정보를 방에서 삭제할까요?</p>
                <fieldset v-else :disabled="saving" class="flex flex-col gap-3 min-w-0 border-0 p-0 m-0">
                    <label>{{ type.name }} *
                        <input v-model="draft.name" :class="field" required maxlength="120" :aria-label="type.name"
                            :placeholder="draft.kind === 'transport' ? '예: KTX 123' : '숙소 이름'" />
                    </label>
                    <label v-if="draft.kind === 'stay'">주소
                        <input v-model="draft.address" :class="field" maxlength="300" placeholder="숙소 주소 또는 지도 링크" />
                    </label>
                    <div v-for="key in ['start', 'end']" :key="key" class="min-w-0 border-t border-surface pt-3">
                        <h4 class="font-semibold text-primary mb-2">{{ type[key] }}</h4>
                        <input v-if="draft.kind === 'transport'" v-model="draft[key === 'start' ? 'origin' : 'destination']"
                            :class="field" :aria-label="type[key] + '지'" maxlength="120" :placeholder="type[key] + '지'" />
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                            <label class="min-w-0">날짜
                                <input type="date" v-model="draft[key + 'Date']" :aria-label="type[key] + ' 날짜'" :class="field"
                                    :min="key === 'end' && draft.startDate ? draft.startDate : '1000-01-01'" max="9999-12-31" />
                            </label>
                            <label class="min-w-0">시각
                                <input type="time" v-model="draft[key + 'Time']" :aria-label="type[key] + ' 시각'" :class="field" />
                            </label>
                        </div>
                    </div>
                    <label>예약번호 (선택)
                        <input v-model="draft.reference" maxlength="120" :class="field" />
                    </label>
                    <p class="text-muted-color text-sm">예약번호도 방 전체에 공개돼요. 비밀번호나 출입 코드는 적지 마세요.</p>
                    <label>메모
                        <textarea v-model="draft.note" :class="field" rows="4" maxlength="5000" placeholder="좌석, 연락처, 예약 링크 등"></textarea>
                    </label>
                </fieldset>
                <p v-if="error" role="alert" class="text-red-500 mt-3">{{ error }}</p>
                <div class="flex justify-end gap-2 mt-4">
                    <Button type="button" label="취소" severity="secondary" :disabled="saving" @click="mode = ''" />
                    <Button type="submit" :label="mode === 'delete' ? '삭제' : '저장'" :severity="mode === 'delete' ? 'danger' : 'primary'"
                        :loading="saving" :disabled="saving || !draft.name.trim()" />
                </div>
            </form>
        </Dialog>
    </section>
</template>
