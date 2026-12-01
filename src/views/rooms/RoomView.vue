<script setup>
import { onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { onAuthStateChanged } from 'firebase/auth';

import { auth } from '@/firebase';
import { subscribeRoom } from '@/services/roomService';

const route = useRoute();
const router = useRouter();

const currentUid = ref(auth.currentUser?.uid ?? null);
const room = ref(null);
const loading = ref(true);
const errorMessage = ref('');
const activeTab = ref('schedule');
const retryCount = ref(0);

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
        activeTab.value = 'schedule';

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
            </section>

            <section class="card">
                <Tabs v-model:value="activeTab">
                    <TabList>
                        <Tab value="schedule">
                            <i class="pi pi-calendar mr-2" aria-hidden="true"></i>
                            일정표
                        </Tab>
                        <Tab value="posts">
                            <i class="pi pi-comments mr-2" aria-hidden="true"></i>
                            게시글
                        </Tab>
                        <Tab value="polls">
                            <i class="pi pi-chart-bar mr-2" aria-hidden="true"></i>
                            투표
                        </Tab>
                    </TabList>

                    <TabPanels>
                        <TabPanel value="schedule">
                            <div class="text-center py-12">
                                <i
                                    class="pi pi-calendar text-4xl text-primary mb-5"
                                    aria-hidden="true"
                                ></i>
                                <h2 class="text-xl font-semibold mb-3">
                                    여행 일정표
                                </h2>
                                <p class="text-muted-color mb-6">
                                    날짜별로 방문할 장소와 시간을 함께 정리해 보세요.
                                </p>
                                <Button
                                    label="일정 추가"
                                    icon="pi pi-plus"
                                    disabled
                                />
                            </div>
                        </TabPanel>

                        <TabPanel value="posts">
                            <div class="text-center py-12">
                                <i
                                    class="pi pi-comments text-4xl text-primary mb-5"
                                    aria-hidden="true"
                                ></i>
                                <h2 class="text-xl font-semibold mb-3">
                                    여행 게시판
                                </h2>
                                <p class="text-muted-color mb-6">
                                    가고 싶은 장소와 여행 정보를 공유해 보세요.
                                </p>
                                <Button
                                    label="글 작성"
                                    icon="pi pi-pencil"
                                    disabled
                                />
                            </div>
                        </TabPanel>

                        <TabPanel value="polls">
                            <div class="text-center py-12">
                                <i
                                    class="pi pi-chart-bar text-4xl text-primary mb-5"
                                    aria-hidden="true"
                                ></i>
                                <h2 class="text-xl font-semibold mb-3">
                                    함께 결정하기
                                </h2>
                                <p class="text-muted-color mb-6">
                                    여러 후보 중 함께 방문할 장소를 투표로 정해 보세요.
                                </p>
                                <Button
                                    label="투표 만들기"
                                    icon="pi pi-plus"
                                    disabled
                                />
                            </div>
                        </TabPanel>
                    </TabPanels>
                </Tabs>
            </section>
        </template>
    </main>
</template>