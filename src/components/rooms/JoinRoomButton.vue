<script setup>
import { ref } from 'vue';
import { joinRoomByCode } from '@/services/roomService';

const props = defineProps({
    rooms: {
        type: Array,
        required: true
    }
});

const visible = ref(false);
const code = ref('');
const joining = ref(false);
const errorMessage = ref('');
const resultMessage = ref('');

function openDialog() {
    code.value = '';
    errorMessage.value = '';
    resultMessage.value = '';
    visible.value = true;
}

async function submit() {
    if (joining.value) return;

    joining.value = true;
    errorMessage.value = '';

    // 참가 요청 전의 목록을 기준으로 중복 참가 안내를 구분한다.
    const existingRoomIds = new Set(props.rooms.map((room) => room.id));

    try {
        const roomId = await joinRoomByCode(code.value);

        resultMessage.value = existingRoomIds.has(roomId)
            ? '이미 참여 중인 방입니다.'
            : '방에 참가했어요. 내 여행 방 목록에서 확인하세요.';

        visible.value = false;
        code.value = '';
    } catch (error) {
        if (
            error.code === 'permission-denied' ||
            error.code === 'not-found'
        ) {
            errorMessage.value = '유효하지 않은 초대 코드이거나 참가할 수 없는 방입니다.';
        } else if (error.code === 'unavailable') {
            errorMessage.value = '인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
        } else if (error.code) {
            errorMessage.value = '참가하지 못했습니다. 잠시 후 다시 시도해 주세요.';
        } else {
            errorMessage.value = error.message;
        }
    } finally {
        joining.value = false;
    }
}
</script>

<template>
    <div>
        <Button
            type="button"
            label="코드로 참가"
            icon="pi pi-sign-in"
            severity="secondary"
            outlined
            @click="openDialog"
        />

        <p
            v-if="resultMessage"
            role="status"
            class="text-sm text-muted-color mt-3 max-w-xs"
        >
            {{ resultMessage }}
        </p>

        <Dialog
            v-model:visible="visible"
            modal
            header="초대 코드로 참가"
            :style="{ width: '30rem', maxWidth: '95vw' }"
            :closable="!joining"
            :closeOnEscape="!joining"
            :dismissableMask="false"
        >
            <form class="flex flex-col gap-5" @submit.prevent="submit">
                <div>
                    <label for="join-code" class="block font-medium mb-2">
                        초대 코드
                    </label>

                    <InputText
                        id="join-code"
                        v-model="code"
                        placeholder="공유받은 코드를 붙여 넣으세요"
                        autocomplete="off"
                        spellcheck="false"
                        class="w-full font-mono"
                        :disabled="joining"
                        required
                    />
                </div>

                <p v-if="errorMessage" role="alert" class="text-red-600">
                    {{ errorMessage }}
                </p>

                <p v-if="joining" role="status" class="text-muted-color">
                    참가 요청을 처리하고 있어요. 연결이 끊겼다면 인터넷 연결을 확인해 주세요.
                </p>

                <div class="flex justify-end gap-3">
                    <Button
                        type="button"
                        label="취소"
                        severity="secondary"
                        outlined
                        :disabled="joining"
                        @click="visible = false"
                    />
                    <Button
                        type="submit"
                        label="참가하기"
                        :loading="joining"
                        :disabled="joining"
                    />
                </div>
            </form>
        </Dialog>
    </div>
</template>