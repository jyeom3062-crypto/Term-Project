<script setup>
import { computed, ref } from 'vue';
import { issueRoomInvite } from '@/services/roomService';

const props = defineProps({
    room: {
        type: Object,
        required: true
    }
});

const busy = ref(false);
const message = ref('');
const errorMessage = ref('');

const inviteCode = computed(() =>
    props.room.inviteToken
        ? `${props.room.id}.${props.room.inviteToken}`
        : ''
);

async function issueCode() {
    if (busy.value) return;

    busy.value = true;
    message.value = '';
    errorMessage.value = '';

    try {
        await issueRoomInvite(props.room.id);
        message.value = '초대 코드가 발급됐어요.';
    } catch {
        errorMessage.value = '코드를 발급하지 못했습니다. 다시 시도해 주세요.';
    } finally {
        busy.value = false;
    }
}

async function copyCode() {
    message.value = '';
    errorMessage.value = '';

    try {
        await navigator.clipboard.writeText(inviteCode.value);
        message.value = '초대 코드를 복사했어요.';
    } catch {
        errorMessage.value = '코드 입력칸을 선택해서 직접 복사해 주세요.';
    }
}
</script>

<template>
    <div class="mt-5 pt-4 border-t border-surface">
        <Button
            v-if="!inviteCode"
            type="button"
            label="초대 코드 발급"
            icon="pi pi-user-plus"
            outlined
            :loading="busy"
            :disabled="busy || room.pending"
            @click="issueCode"
        />

        <div v-else class="flex flex-col gap-3">
            <label :for="`invite-${room.id}`" class="font-medium">
                초대 코드
            </label>

            <InputText
                :id="`invite-${room.id}`"
                :modelValue="inviteCode"
                readonly
                class="w-full font-mono text-sm"
                @focus="$event.target.select()"
            />

            <Button
                type="button"
                label="코드 복사"
                icon="pi pi-copy"
                outlined
                :disabled="busy || room.pending"
                @click="copyCode"
            />
        </div>

        <p v-if="message" role="status" class="text-sm text-muted-color mt-3">
            {{ message }}
        </p>

        <p v-if="errorMessage" role="alert" class="text-sm text-red-600 mt-3">
            {{ errorMessage }}
        </p>
    </div>
</template>