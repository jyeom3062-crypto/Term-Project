<script setup>
import { reactive, ref } from 'vue';
import { SingleFlightCommand } from '@/commands/SingleFlightCommand.mjs';
import { UpdateScheduleCommand, DeleteScheduleCommand } from '@/commands/scheduleCommands.mjs';
import {
    updateSchedule,
    deleteSchedule
} from '@/services/scheduleService';

const props = defineProps({
    roomId: {
        type: String,
        required: true
    }
});

const emit = defineEmits(['completed']);

const visible = ref(false);
const mode = ref('edit');
const target = ref(null);
const busy = ref(false);
const blocked = ref(false);
const errorMessage = ref('');

const form = reactive({
    title: '',
    date: '',
    time: '',
    place: '',
    note: ''
});

const inputClass =
    'w-full rounded-md border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2';

function open(action, schedule) {
    if (busy.value || visible.value || schedule.pending) return;

    mode.value = action;

    // 목록이 실시간 갱신되어도 이 버전과 입력 내용은 유지한다.
    target.value = {
        id: schedule.id,
        title: schedule.title,
        version: schedule.version ?? 0
    };

    Object.assign(form, {
        title: schedule.title,
        date: schedule.date,
        time: schedule.time,
        place: schedule.place,
        note: schedule.note
    });

    blocked.value = false;
    errorMessage.value = '';
    visible.value = true;
}

// 제출 전체를 감싸야 서비스 호출과 완료 알림이 모두 한 번씩 실행된다.
const submitCommand = new SingleFlightCommand({ execute: submitOnce });

async function submitOnce() {
    if (!visible.value || blocked.value || !target.value) return;

    busy.value = true;
    errorMessage.value = '';

    try {
        const command = mode.value === 'edit'
            ? new UpdateScheduleCommand(updateSchedule, props.roomId, target.value, form)
            : new DeleteScheduleCommand(deleteSchedule, props.roomId, target.value);

        await command.execute();

        visible.value = false;

        emit(
            'completed',
            mode.value === 'edit'
                ? '일정을 수정했습니다.'
                : '일정을 삭제했습니다.'
        );
    } catch (error) {
        if (
            error.code === 'schedule/conflict'
            || error.code === 'schedule/deleted'
        ) {
            blocked.value = true;
            errorMessage.value = error.message;
        } else if (error.code === 'permission-denied') {
            errorMessage.value =
                '처리 권한이 없습니다. 방 참여 여부와 Firestore 규칙을 확인해 주세요.';
        } else if (error.code) {
            errorMessage.value =
                '처리하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.';
        } else {
            errorMessage.value = error.message;
        }

        console.error('일정 처리 실패:', error.code ?? error.message);
    } finally {
        busy.value = false;
    }
}

defineExpose({ open });
</script>

<template>
    <Dialog
        v-model:visible="visible"
        :header="mode === 'edit' ? '일정 수정' : '일정 삭제'"
        modal
        :closable="!busy"
        :close-on-escape="!busy"
        :dismissable-mask="false"
        :style="{ width: '34rem', maxWidth: '95vw' }"
    >
        <form @submit.prevent="submitCommand.execute()">
            <fieldset :disabled="busy" class="border-0 p-0 m-0 min-w-0">
                <div v-if="mode === 'edit'" class="flex flex-col gap-4">
                    <div>
                        <label for="edit-title" class="block mb-2">
                            일정 제목 *
                        </label>
                        <InputText
                            id="edit-title"
                            v-model="form.title"
                            class="w-full"
                            maxlength="80"
                            required
                        />
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label for="edit-date" class="block mb-2">
                                날짜 *
                            </label>
                            <input
                                id="edit-date"
                                v-model="form.date"
                                type="date"
                                min="1000-01-01"
                                max="9999-12-31"
                                :class="inputClass"
                                required
                            />
                        </div>

                        <div>
                            <label for="edit-time" class="block mb-2">
                                시간 *
                            </label>
                            <input
                                id="edit-time"
                                v-model="form.time"
                                type="time"
                                step="60"
                                :class="inputClass"
                                required
                            />
                        </div>
                    </div>

                    <div>
                        <label for="edit-place" class="block mb-2">
                            장소
                        </label>
                        <InputText
                            id="edit-place"
                            v-model="form.place"
                            class="w-full"
                            maxlength="100"
                        />
                    </div>

                    <div>
                        <label for="edit-note" class="block mb-2">
                            메모
                        </label>
                        <textarea
                            id="edit-note"
                            v-model="form.note"
                            rows="4"
                            maxlength="1000"
                            :class="inputClass"
                        ></textarea>
                    </div>
                </div>

                <div v-else>
                    <p class="font-semibold break-words mb-3">
                        {{ target?.title }}
                    </p>
                    <p>이 일정을 삭제할까요? 삭제하면 되돌릴 수 없습니다.</p>
                </div>
            </fieldset>

            <p v-if="busy" role="status" class="text-muted-color mt-4">
                서버에서 처리 중입니다.
            </p>

            <p v-if="errorMessage" role="alert" class="text-red-500 mt-4">
                {{ errorMessage }}
            </p>

            <p v-if="blocked" class="text-muted-color text-sm mt-3">
                <template v-if="mode === 'edit'">
                    작성한 내용은 이 창에 남아 있습니다.
                    필요한 내용을 복사한 뒤 창을 닫고 최신 일정을 다시 열어 주세요.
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
                    :disabled="busy || blocked"
                />
            </div>
        </form>
    </Dialog>
</template>