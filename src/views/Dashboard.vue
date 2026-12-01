<script setup>
import { onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { onAuthStateChanged } from 'firebase/auth';
import RoomInvite from '@/components/rooms/RoomInvite.vue';
import JoinRoomButton from '@/components/rooms/JoinRoomButton.vue';

import { auth } from '@/firebase';
import { createRoom, subscribeMyRooms } from '@/services/roomService';

const router = useRouter();

const rooms = ref([]);
const loading = ref(true);
const listError = ref('');

const createDialog = ref(false);
const roomName = ref('');
const destination = ref('');
const saving = ref(false);
const saveError = ref('');

let stopRooms = () => {};

function startRoomSubscription(user) {
    stopRooms();
    stopRooms = () => {};

    rooms.value = [];
    listError.value = '';
    loading.value = true;

    if (!user) {
        loading.value = false;
        createDialog.value = false;
        void router.replace('/auth/login');
        return;
    }

    stopRooms = subscribeMyRooms(
        user.uid,
        (result) => {
            rooms.value = result;
            loading.value = false;
        },
        (error) => {
            rooms.value = [];
            loading.value = false;
            listError.value = '방 목록을 불러오지 못했습니다. 다시 시도해 주세요.';
            console.error('방 목록 조회 실패:', error.code);
        }
    );
}

const stopAuth = onAuthStateChanged(auth, startRoomSubscription);

onUnmounted(() => {
    stopAuth();
    stopRooms();
});

function retryLoad() {
    startRoomSubscription(auth.currentUser);
}

function openCreateDialog() {
    roomName.value = '';
    destination.value = '';
    saveError.value = '';
    createDialog.value = true;
}

async function submitRoom() {
    if (saving.value) return;

    saveError.value = '';
    saving.value = true;

    try {
        await createRoom(roomName.value, destination.value);
        createDialog.value = false;
    } catch (error) {
        if (error.code === 'permission-denied') {
            saveError.value = '방을 만들 권한이 없습니다. 로그인 상태를 확인해 주세요.';
        } else if (error.code === 'unavailable') {
            saveError.value = '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.';
        } else if (error.code) {
            saveError.value = '방을 만들지 못했습니다. 다시 시도해 주세요.';
        } else {
            saveError.value = error.message;
        }

        console.error('방 생성 실패:', error.code ?? error.message);
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <main>
        <section class="card">
            <div class="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 class="text-3xl font-bold mb-2">내 여행 방</h1>
                    <p class="text-muted-color">
                        함께 갈 사람들과 정보를 나누고 여행 일정을 만들어 보세요.
                    </p>
                </div>

                <div class="flex flex-wrap gap-3">
                    <Button
                        label="방 만들기"
                        icon="pi pi-plus"
                        @click="openCreateDialog"
                    />
                    <JoinRoomButton :rooms="rooms" />
                </div>
            </div>
        </section>

        <section v-if="loading" class="card text-center py-12" role="status">
            <i class="pi pi-spin pi-spinner mr-2" aria-hidden="true"></i>
            여행 방을 불러오는 중입니다.
        </section>

        <section v-else-if="listError" class="card text-center py-12">
            <p role="alert" class="text-red-600 dark:text-red-400 mb-4">
                {{ listError }}
            </p>
            <Button label="다시 시도" outlined @click="retryLoad" />
        </section>

        <section v-else-if="rooms.length === 0" class="card text-center py-16">
            <i class="pi pi-map text-5xl text-primary mb-6" aria-hidden="true"></i>
            <h2 class="text-xl font-semibold mb-3">
                아직 참여 중인 여행 방이 없어요
            </h2>
            <p class="text-muted-color mb-6">
                첫 번째 여행 방을 만들어 보세요.
            </p>
            <Button label="방 만들기" icon="pi pi-plus" @click="openCreateDialog" />
        </section>

        <section v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            <article v-for="room in rooms" :key="room.id" class="card mb-0">
                <div class="flex items-center gap-3 mb-4">
                    <i class="pi pi-map-marker text-primary" aria-hidden="true"></i>
                    <span class="text-muted-color break-words">
                        {{ room.destination }}
                    </span>
                </div>

                <h2 class="text-xl font-semibold mb-4 break-words">
                    {{ room.name }}
                </h2>

                <p class="text-muted-color">
                    <i class="pi pi-users mr-2" aria-hidden="true"></i>
                    참여자 {{ room.memberIds.length }}명
                </p>

                <p v-if="room.pending" class="text-sm text-muted-color mt-3" role="status">
                    서버에 저장 중…
                </p>
                
                <Button
                    type="button"
                    label="입장하기"
                    icon="pi pi-arrow-right"
                    class="w-full mt-5"
                    :disabled="room.pending"
                    @click="router.push({
                        name: 'room',
                        params: { roomId: room.id }
                    })"
                />
                
                <RoomInvite
                    v-if="room.ownerId === auth.currentUser?.uid"
                    :room="room"
                />
            </article>
        </section>

        <Dialog
            v-model:visible="createDialog"
            modal
            header="새 여행 방 만들기"
            :style="{ width: '28rem', maxWidth: '95vw' }"
            :closable="!saving"
            :closeOnEscape="!saving"
            :dismissableMask="false"
        >
            <form class="flex flex-col gap-5" @submit.prevent="submitRoom">
                <div>
                    <label for="room-name" class="block font-medium mb-2">
                        방 이름
                    </label>
                    <InputText
                        id="room-name"
                        v-model="roomName"
                        placeholder="예: 친구들과 도쿄 여행"
                        maxlength="50"
                        class="w-full"
                        :disabled="saving"
                        required
                    />
                </div>

                <div>
                    <label for="destination" class="block font-medium mb-2">
                        여행지
                    </label>
                    <InputText
                        id="destination"
                        v-model="destination"
                        placeholder="예: 도쿄"
                        maxlength="50"
                        class="w-full"
                        :disabled="saving"
                        required
                    />
                </div>

                <p v-if="saveError" role="alert" class="text-red-600 dark:text-red-400">
                    {{ saveError }}
                </p>

                <p v-if="saving" role="status" class="text-muted-color">
                    서버에 저장하고 있어요. 연결이 끊겼다면 인터넷 연결을 확인해 주세요.
                </p>

                <div class="flex justify-end gap-3">
                    <Button
                        type="button"
                        label="취소"
                        severity="secondary"
                        outlined
                        :disabled="saving"
                        @click="createDialog = false"
                    />
                    <Button
                        type="submit"
                        label="만들기"
                        icon="pi pi-plus"
                        :loading="saving"
                        :disabled="saving"
                    />
                </div>
            </form>
        </Dialog>
    </main>
</template>