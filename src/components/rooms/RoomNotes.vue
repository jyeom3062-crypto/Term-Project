<script setup>
import { computed, reactive, ref, watch } from 'vue';
import RoomContent from './RoomContent.vue';
import { changeNote, createNote, subscribeNotes } from '@/services/noteService';
import { findNotes, noteTitle } from '@/utils/notes.mjs';

const props = defineProps({
    roomId: { type: String, required: true },
    currentUid: { type: String, required: true },
    isOwner: Boolean,
    active: Boolean
});

const notes = ref([]);
const search = ref('');
const results = computed(() => findNotes(notes.value, search.value));
const loading = ref(true);
const retry = ref(0);
const listError = ref('');
const original = ref(null);
const draft = reactive({ title: '', body: '' });
const mode = ref('');
const saving = ref(false);
const error = ref('');
const latest = computed(() => notes.value.find(n => n.id === original.value?.id));
const conflict = computed(() => original.value && original.value.version !== latest.value?.version);
const dirty = computed(() => draft.title !== (original.value?.title ?? '') || draft.body !== (original.value?.body ?? ''));
const field = 'w-full rounded-lg border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2';

function message(e) {
    if (e.code === 'permission-denied') return '방 참여 여부와 메모 권한을 확인해 주세요.';
    return e.code ? '연결 상태를 확인하고 다시 시도해 주세요.' : e.message;
}

watch([() => props.active, retry], ([active], previous, onCleanup) => {
    if (!active) return;
    loading.value = true;
    listError.value = '';
    onCleanup(subscribeNotes(props.roomId, rows => {
        notes.value = rows;
        loading.value = false;
    }, e => {
        notes.value = [];
        loading.value = false;
        listError.value = message(e);
    }));
}, { immediate: true });

function openEditor(action, note = null) {
    original.value = note;
    draft.title = note?.title ?? '';
    draft.body = note?.body ?? '';
    mode.value = action;
    error.value = '';
}

function closeEditor() {
    if (saving.value) return;
    if (mode.value === 'edit' && dirty.value && !window.confirm('저장하지 않은 내용을 버릴까요?')) return;
    mode.value = '';
}

async function save(copy = false) {
    if (saving.value || loading.value || listError.value || (conflict.value && !copy)) return;
    saving.value = true;
    error.value = '';
    try {
        if (copy || !original.value) await createNote(props.roomId, draft);
        else await changeNote(props.roomId, original.value, mode.value === 'delete' ? null : draft);
        search.value = '';
        mode.value = '';
    } catch (e) {
        error.value = message(e);
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <section class="pt-4" aria-label="공유 메모">
        <div class="flex items-center gap-3 justify-between mb-2">
            <h2 class="text-xl font-semibold">공유 메모</h2>
            <Button label="새 메모" icon="pi pi-plus" :disabled="loading || !!listError" @click="openEditor('edit')" />
        </div>
        <p class="text-muted-color mb-5">방 참여자 모두가 읽고 수정할 수 있어요. 저장한 메모는 최근 수정 순으로 보여요.</p>
        <p v-if="loading" role="status">메모를 불러오는 중입니다.</p>
        <div v-else-if="listError">
            <p role="alert" class="text-red-500 mb-3">{{ listError }}</p>
            <Button label="다시 시도" @click="retry++" />
        </div>
        <div v-else-if="!notes.length" class="py-10 text-center text-muted-color">
            <i class="pi pi-file-edit text-3xl mb-3" aria-hidden="true"></i>
            <p>예약 정보나 여행 아이디어를 자유롭게 적어 보세요.</p>
        </div>
        <template v-else>
            <input v-model="search" type="search" :class="field" class="mb-4" placeholder="제목이나 내용 검색" aria-label="메모 검색" />
            <p v-if="!results.length" role="status">검색 결과가 없어요.</p>
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                <article v-for="note in results" :key="note.id" class="min-w-0 border border-surface rounded-xl p-4">
                    <div class="flex items-center gap-1">
                        <button type="button" class="flex-1 min-w-0 truncate font-semibold text-lg text-left hover:text-primary"
                            :title="noteTitle(note)" @click="openEditor('edit', note)">{{ noteTitle(note) }}</button>
                        <Button text rounded icon="pi pi-pencil" severity="secondary" :aria-label="noteTitle(note) + ' 수정'"
                            @click="openEditor('edit', note)" />
                        <Button v-if="isOwner || note.createdBy === currentUid" text rounded icon="pi pi-trash" severity="danger"
                            :aria-label="noteTitle(note) + ' 삭제'" @click="openEditor('delete', note)" />
                    </div>
                    <RoomContent v-if="note.body" :text="note.body" class="my-3 max-h-64 overflow-y-auto leading-7" />
                    <p class="text-sm text-muted-color mt-2">{{ note.updatedAt.toDate().toLocaleString('ko-KR') }} 수정</p>
                </article>
            </div>
        </template>

        <Dialog :visible="!!mode" modal :closable="!saving" :close-on-escape="!saving"
            :header="mode === 'delete' ? '메모 삭제' : original ? '메모 수정' : '새 메모'"
            :style="{ width: mode === 'delete' ? '28rem' : '48rem', maxWidth: '94vw' }" @update:visible="closeEditor">
            <form class="flex flex-col gap-3" @submit.prevent="save()" @keydown.ctrl.enter.prevent="save()" @keydown.meta.enter.prevent="save()">
                <p v-if="mode === 'delete'" class="break-all">‘{{ noteTitle(original) }}’ 메모를 방에서 삭제할까요?</p>
                <template v-else>
                    <input v-model="draft.title" :class="field" class="text-lg font-semibold" maxlength="120"
                        aria-label="메모 제목" placeholder="제목 (선택)" :disabled="saving" />
                    <textarea v-model="draft.body" :class="field" class="leading-7 resize-y" maxlength="50000"
                        style="height: 43vh" aria-label="메모 내용" placeholder="자유롭게 작성하세요." :disabled="saving"></textarea>
                    <p class="text-muted-color text-sm text-right">{{ draft.body.length.toLocaleString('ko-KR') }} / 50,000</p>
                </template>
                <div v-if="conflict && !saving && !listError" role="alert" class="rounded-lg border border-surface p-3">
                    <p>{{ latest ? '다른 참여자가 먼저 수정했어요.' : '원본이 삭제됐어요.' }}</p>
                    <p v-if="mode === 'edit'">작성 중인 내용은 새 메모로 저장할 수 있어요.</p>
                    <details v-if="latest" class="mt-2">
                        <summary class="cursor-pointer">최신 내용 보기</summary>
                        <strong class="break-all">{{ latest.title }}</strong>
                        <RoomContent :text="latest.body" class="max-h-48 overflow-y-auto" />
                    </details>
                </div>
                <p v-if="error || listError" role="alert" class="text-red-500">{{ error || listError }}</p>
                <div class="flex justify-end gap-2">
                    <Button type="button" label="취소" severity="secondary" :disabled="saving" @click="closeEditor" />
                    <Button v-if="conflict && mode === 'edit' && !saving" type="button" label="새 메모로 저장"
                        :disabled="!!listError || (!draft.title.trim() && !draft.body.trim())" @click="save(true)" />
                    <Button v-else type="submit" :label="mode === 'delete' ? '삭제' : '저장'" :loading="saving"
                        :severity="mode === 'delete' ? 'danger' : 'primary'"
                        :disabled="saving || !!listError || !!conflict || (mode === 'edit' && (!dirty || (!draft.title.trim() && !draft.body.trim())))" />
                </div>
            </form>
        </Dialog>
    </section>
</template>
