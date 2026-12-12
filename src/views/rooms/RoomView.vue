<script setup>
import { vTabEdges } from '@/directives/tabEdges';
import OpenPollCount from '@/components/rooms/OpenPollCount.vue';
import { onAuthStateChanged } from 'firebase/auth';
import { nextTick, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import RoomExpenses from '@/components/rooms/RoomExpenses.vue';
import RoomBookings from '@/components/rooms/RoomBookings.vue';
import RoomNotes from '@/components/rooms/RoomNotes.vue';
import RoomPacking from '@/components/rooms/RoomPacking.vue';
import RoomTimetable from '@/components/rooms/RoomTimetable.vue';
import RoomSchedule from '@/components/rooms/RoomSchedule.vue';
import { auth } from '@/firebase';
import { changeRoomNotice, deleteRoom, subscribeRoom } from '@/services/roomService';
import RoomNotice from '@/components/rooms/RoomNotice.vue';
import RoomPosts from '@/components/rooms/RoomPosts.vue';
import RoomPolls from '@/components/rooms/RoomPolls.vue';

const route = useRoute();
const router = useRouter();

const currentUid = ref(auth.currentUser?.uid ?? null);
const room = ref(null);
const loading = ref(true);
const errorMessage = ref('');
const activeTab = ref('schedule');
const linkedPollIds = ref(new Set());
const pollPanel = ref(null);
function startCandidatePoll(posts) {
    if (pollPanel.value?.startFromPosts(posts)) activeTab.value = 'polls';
}
const schedulePanel = ref(null);

function schedulePost(post) {
    if (schedulePanel.value?.startFromPost(post)) activeTab.value = 'schedule';
}
function schedulePoll(candidate) {
    if (schedulePanel.value?.startFromPoll(candidate)) activeTab.value = 'schedule';
}

async function showPollSchedule(id) {
    activeTab.value = 'schedule';
    const scheduleId = 'poll-' + id;
    schedulePanel.value?.revealSchedule(scheduleId);
    await nextTick();
    document.getElementById('schedule-' + scheduleId)?.focus();
}

const retryCount = ref(0);

const changingNotice = ref(false);

async function setNotice(postId) {
    const target = room.value;
    if (!target || target.ownerId !== currentUid.value || changingNotice.value) return;
    const previousId = target.pinnedPostId ?? null;
    if (previousId === postId) return;
    if (previousId && postId && !window.confirm('현재 공지를 이 게시글로 교체할까요?')) return;

    changingNotice.value = true;
    try {
        await changeRoomNotice(target.id, previousId, postId);
        if (postId && room.value?.id === target.id) {
            await nextTick();
            document.getElementById('room-notice')?.focus();
        }
    } catch (error) {
        if (room.value?.id === target.id) {
            window.alert(error.code ? '공지를 변경하지 못했습니다. 권한과 연결 상태를 확인해 주세요.' : error.message);
        }
    } finally {
        changingNotice.value = false;
    }
}

const deleting = ref(false);
const deleteError = ref('');

async function confirmDeleteRoom() {
    const target = room.value;
    if (!target || target.ownerId !== currentUid.value || deleting.value) return;
    if (!window.confirm(`‘${target.name}’ 방을 삭제할까요? 모든 참여자가 일정, 게시글, 투표에 접근할 수 없게 되며 복구할 수 없습니다.`)) return;

    deleting.value = true;
    deleteError.value = '';
    try {
        await deleteRoom(target.id);
        if (route.params.roomId === target.id) await router.replace('/');
    } catch (error) {
        if (route.params.roomId === target.id) {
            deleteError.value = error.code === 'permission-denied'
                ? '방 삭제 권한이 없습니다.'
                : '방을 삭제하지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.';
        }
    } finally {
        deleting.value = false;
    }
}

const stopAuth = onAuthStateChanged(auth, (user) => {
    currentUid.value = user?.uid ?? null;
});

watch(
    [
        () => route.params.roomId,
        currentUid,
        retryCount
    ],
    ([roomId, uid], oldValues, onCleanup) => {
        room.value = null;
        loading.value = true;
        errorMessage.value = '';
        linkedPollIds.value = new Set();
        activeTab.value = 'schedule';
        deleteError.value = '';

        if (!uid) {
            loading.value = false;
            void router.replace('/auth/login');
            return;
        }

        if (
            typeof roomId !== 'string' ||
            !/^[A-Za-z0-9]{20}$/.test(roomId)
        ) {
            loading.value = false;
            errorMessage.value = '올바르지 않은 방 주소입니다.';
            return;
        }

        let active = true;

        const stopRoom = subscribeRoom(
            roomId,
            (result) => {
                if (!active) return;

                loading.value = false;

                if (!result || !result.memberIds.includes(uid)) {
                    room.value = null;
                    errorMessage.value = '방이 없거나 접근 권한이 없습니다.';
                    return;
                }

                errorMessage.value = '';
                room.value = result;
            },
            (error) => {
                if (!active) return;

                room.value = null;
                loading.value = false;

                errorMessage.value =
                    error.code === 'permission-denied'
                        ? '방이 없거나 접근 권한이 없습니다.'
                        : '방 정보를 불러오지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.';

                console.error('방 조회 실패:', error.code);
            }
        );

        onCleanup(() => {
            active = false;
            stopRoom();
        });
    },
    { immediate: true, flush: 'sync' }
);

onUnmounted(() => {
    stopAuth();
});

function retry() {
    retryCount.value += 1;
}
</script>

<template>
    <main>
        <div class="mb-5">
            <Button
                type="button"
                label="내 여행 방"
                icon="pi pi-arrow-left"
                severity="secondary"
                text
                @click="router.push('/')"
            />
        </div>

        <p v-if="deleteError" role="alert" class="mb-4 text-red-500">{{ deleteError }}</p>

        <section
            v-if="loading"
            class="card text-center py-16"
            role="status"
        >
            <i
                class="pi pi-spin pi-spinner text-2xl mb-4"
                aria-hidden="true"
            ></i>
            <p>방 정보를 불러오는 중입니다.</p>
            <p class="text-muted-color text-sm mt-2">
                오래 걸리면 인터넷 연결을 확인해 주세요.
            </p>
        </section>

        <section
            v-else-if="errorMessage"
            class="card text-center py-16"
        >
            <i
                class="pi pi-lock text-4xl text-muted-color mb-5"
                aria-hidden="true"
            ></i>

            <h1 class="text-xl font-semibold mb-3">
                방을 열 수 없습니다
            </h1>

            <p role="alert" class="text-muted-color mb-6">
                {{ errorMessage }}
            </p>

            <div class="flex justify-center gap-3">
                <Button
                    label="목록으로"
                    severity="secondary"
                    outlined
                    @click="router.push('/')"
                />
                <Button
                    label="다시 시도"
                    icon="pi pi-refresh"
                    @click="retry"
                />
            </div>
        </section>

        <template v-else-if="room">
            <section class="card">
                <div class="flex items-center gap-2 text-muted-color mb-3">
                    <i class="pi pi-map-marker" aria-hidden="true"></i>
                    <span class="break-words">{{ room.destination }}</span>
                </div>

                <h1 class="text-3xl font-bold mb-4 break-words">
                    {{ room.name }}
                </h1>

                <div class="flex flex-wrap items-center gap-4 text-muted-color">
                    <span>
                        <i class="pi pi-users mr-2" aria-hidden="true"></i>
                        참여자 {{ room.memberIds.length }}명
                    </span>

                    <span>
                        {{ room.ownerId === currentUid ? '내 역할: 방장' : '내 역할: 참여자' }}
                    </span>
                </div>
                <Button
                    v-if="room.ownerId === currentUid"
                    type="button"
                    label="방 삭제"
                    icon="pi pi-trash"
                    severity="danger"
                    outlined
                    class="mt-4"
                    :loading="deleting"
                    @click="confirmDeleteRoom"
                />
            </section>

            <RoomNotice
                v-if="room.pinnedPostId"
                :key="`${room.id}:${room.pinnedPostId}:${currentUid}`"
                :room-id="room.id"
                :post-id="room.pinnedPostId"
                :is-owner="room.ownerId === currentUid"
                :busy="changingNotice"
                @unpin="setNotice(null)"
            />

            <section class="card">
                <Tabs v-model:value="activeTab">
                    <TabList v-tab-edges class="room-tabs whitespace-nowrap">
                        <Tab value="schedule">
                            <i class="pi pi-calendar mr-2" aria-hidden="true"></i>
                            일정표
                        </Tab>
                        <Tab value="timetable">
                            <i class="pi pi-table mr-2" aria-hidden="true"></i>
                            시간표
                        </Tab>
                        <Tab value="bookings">
                            <i class="pi pi-briefcase mr-2" aria-hidden="true"></i>
                            교통·숙소
                        </Tab>
                        <Tab value="expenses">
                            <i class="pi pi-wallet mr-2" aria-hidden="true"></i>
                            가계부
                        </Tab>
                        <Tab value="posts">
                            <i class="pi pi-comments mr-2" aria-hidden="true"></i>
                            게시글
                        </Tab>
                        <Tab value="polls">
                            <i class="pi pi-chart-bar mr-2" aria-hidden="true"></i>
                            투표
                            <OpenPollCount :room-id="room.id" :current-uid="currentUid" />
                        </Tab>
                        <Tab value="packing">
                            <i class="pi pi-check-square mr-2" aria-hidden="true"></i>
                            준비물
                        </Tab>
                        <Tab value="notes">
                            <i class="pi pi-file-edit mr-2" aria-hidden="true"></i>
                            메모
                        </Tab>
                    </TabList>

                    <TabPanels>
                        <TabPanel value="schedule">
                            <RoomSchedule :destination="room.destination" @linked-polls="linkedPollIds = $event" ref="schedulePanel" :key="room.id" :room-id="room.id" />
                        </TabPanel>

                        <TabPanel value="timetable">
                            <p v-if="schedulePanel?.listError" role="alert">{{ schedulePanel.listError }}</p>
                            <p v-else-if="!schedulePanel || schedulePanel.loading" role="status">일정을 불러오는 중입니다.</p>
                            <RoomTimetable
                                v-else-if="activeTab === 'timetable'"
                                :key="room.id"
                                :room-id="room.id"
                                :schedules="schedulePanel.schedules"
                            />
                        </TabPanel>

                        <TabPanel value="bookings">
                            <RoomBookings
                                v-if="activeTab === 'bookings'"
                                :key="`${room.id}:${currentUid}`"
                                :room-id="room.id"
                                :current-uid="currentUid"
                                :is-owner="room.ownerId === currentUid"
                            />
                        </TabPanel>

                        <TabPanel value="expenses">
                            <RoomExpenses
                                v-if="activeTab === 'expenses'"
                                :key="`${room.id}:${currentUid}`"
                                :room-id="room.id"
                                :current-uid="currentUid"
                                :is-owner="room.ownerId === currentUid"
                            />
                        </TabPanel>

                        <TabPanel value="posts">
                            <RoomPosts
                                :key="`${room.id}:${currentUid}`"
                                :is-owner="room.ownerId === currentUid"
                                :pinned-post-id="room.pinnedPostId"
                                :changing-notice="changingNotice"
                                @pin="setNotice"
                                @schedule-post="schedulePost"
                                @candidate-poll="startCandidatePoll"
                                :room-id="room.id"
                                :current-uid="currentUid"
                            />
                        </TabPanel>

                        <TabPanel value="polls">
                            <RoomPolls ref="pollPanel"
                                :linked-poll-ids="linkedPollIds"
                                @schedule-poll="schedulePoll"
                                @show-schedule="showPollSchedule"
                                :key="`${room.id}:${currentUid}`"
                                :room-id="room.id"
                                :current-uid="currentUid"
                            />
                        </TabPanel>
                        <TabPanel value="packing">
                            <RoomPacking
                                v-if="activeTab === 'packing'"
                                :key="`${room.id}:${currentUid}`"
                                :room-id="room.id"
                                :current-uid="currentUid"
                                :is-owner="room.ownerId === currentUid"
                            />
                        </TabPanel>
                        <TabPanel value="notes">
                            <RoomNotes
                                :key="`${room.id}:${currentUid}`"
                                :active="activeTab === 'notes'"
                                :room-id="room.id"
                                :current-uid="currentUid"
                                :is-owner="room.ownerId === currentUid"
                            />
                        </TabPanel>
                    </TabPanels>
                </Tabs>
            </section>
        </template>
    </main>
</template>

<style scoped>
.room-tabs :deep(.p-tablist-tab-list) {
    width: max-content;
    min-width: 100%;
}

.room-tabs[data-at-start] :deep(.p-tablist-prev-button),
.room-tabs[data-at-end] :deep(.p-tablist-next-button) {
    display: none;
}
</style>
