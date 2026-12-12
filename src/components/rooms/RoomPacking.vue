<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { addPackingItem, changePackingItem, markPacked, subscribePacking } from '@/services/packingService';
import { packingCategories, packingGroups } from '@/utils/packing.mjs';

const props = defineProps({
    roomId: { type: String, required: true },
    currentUid: { type: String, required: true },
    isOwner: Boolean
});

const items = ref([]);
const groups = computed(() => packingGroups(items.value, props.currentUid));
const completed = computed(() => groups.value.reduce((sum, group) => sum + group.count, 0));
const draft = reactive({ category: 'clothes', name: '' });
const edit = reactive({ category: '', name: '' });
const selected = ref(null);
const deleting = ref(false);
const loading = ref(true);
const retry = ref(0);
const listError = ref('');
const error = ref('');
const saving = ref(false);
const checking = reactive(new Map());
const fieldClass = 'rounded-md border border-surface bg-surface-0 dark:bg-surface-950 text-color px-3 py-2 min-w-0';

function message(e) {
    if (e.code === 'permission-denied') return '권한이 없습니다. 방 참여 여부와 Firestore 규칙을 확인해 주세요.';
    if (e.code === 'not-found') return '이미 삭제된 준비물입니다.';
    return e.code ? '연결 상태를 확인하고 다시 시도해 주세요.' : e.message;
}

watch(retry, (_, previous, onCleanup) => {
    loading.value = true;
    listError.value = '';
    onCleanup(subscribePacking(props.roomId, rows => {
        items.value = rows;
        loading.value = false;
    }, e => {
        items.value = [];
        selected.value = null;
        listError.value = message(e);
        loading.value = false;
    }));
}, { immediate: true });

async function toggle(item, event) {
    const input = event.target;
    const checked = input.checked;
    if (checking.has(item.id)) return;
    checking.set(item.id, checked);
    error.value = '';
    try {
        await markPacked(props.roomId, item.id, checked);
    } catch (e) {
        error.value = message(e);
    } finally {
        checking.delete(item.id);
    }
}

function openItem(item, remove) {
    selected.value = item;
    edit.name = item.name;
    edit.category = item.category;
    deleting.value = remove;
    error.value = '';
}

async function save() {
    if (saving.value || loading.value || listError.value) return;
    saving.value = true;
    error.value = '';
    try {
        if (selected.value) {
            await changePackingItem(props.roomId, selected.value, deleting.value ? null : edit);
            selected.value = null;
        } else {
            await addPackingItem(props.roomId, draft.category, draft.name);
            draft.name = '';
        }
    } catch (e) {
        error.value = message(e);
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <section class="pt-4" aria-label="여행 준비물">
        <h2 class="text-xl font-semibold mb-2">여행 준비물</h2>
        <p class="text-muted-color mb-5">목록은 방에서 공유해요. 챙긴 물건을 체크하면 내 준비율에 반영돼요.</p>
        <p v-if="loading" role="status">준비물을 불러오는 중입니다.</p>
        <div v-else-if="listError">
            <p role="alert" class="text-red-500 mb-3">{{ listError }}</p>
            <Button label="다시 시도" icon="pi pi-refresh" @click="retry++" />
        </div>
        <template v-else>
            <div v-if="items.length" class="mb-5">
                <div class="flex justify-between mb-2 font-semibold" role="status">
                    <span>내 준비율 · {{ completed }} / {{ items.length }}개</span>
                    <span class="text-primary">{{ Math.floor(completed * 100 / items.length) }}%</span>
                </div>
                <progress class="w-full h-2" aria-label="내 준비율" :value="completed" :max="items.length"></progress>
            </div>

            <form class="flex flex-col sm:flex-row gap-2 mb-5" @submit.prevent="save">
                <select v-model="draft.category" aria-label="분류" :class="fieldClass" :disabled="saving">
                    <option v-for="(label, key) in packingCategories" :key="key" :value="key">{{ label }}</option>
                </select>
                <input v-model="draft.name" :class="fieldClass" class="flex-1" aria-label="준비물 이름"
                    placeholder="준비물 이름 입력" required maxlength="80" :disabled="saving" />
                <Button type="submit" label="추가" icon="pi pi-plus" :loading="saving && !selected" :disabled="saving || !draft.name.trim()" />
            </form>
            <p v-if="error && !selected" role="alert" class="text-red-500 mb-3">{{ error }}</p>
            <p v-if="!items.length" class="text-muted-color text-center py-8">아직 준비물이 없어요. 분류를 고르고 첫 준비물을 추가해 보세요.</p>
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                <section v-for="group in groups" :key="group.key" class="rounded-xl border border-surface p-4 min-w-0">
                    <h3 class="flex justify-between items-center text-lg font-semibold mb-2">
                        {{ group.label }}
                        <span class="text-sm text-primary">{{ group.count }} / {{ group.rows.length }}</span>
                    </h3>
                    <ul class="list-none p-0 m-0">
                        <li v-for="item in group.rows" :key="item.id" class="flex items-center gap-1 border-t border-surface py-1">
                            <label class="flex flex-1 min-w-0 items-center gap-3 cursor-pointer py-2">
                                <input type="checkbox" class="w-5 h-5 shrink-0" :checked="checking.get(item.id) ?? item.packed"
                                    :disabled="item.pending || checking.has(item.id)" @change="toggle(item, $event)" />
                                <span class="break-all" :class="{ 'line-through text-muted-color': item.packed }">{{ item.name }}</span>
                            </label>
                            <template v-if="isOwner || item.createdBy === currentUid">
                                <Button text rounded severity="secondary" icon="pi pi-pencil" :aria-label="item.name + ' 수정'"
                                    :disabled="saving || item.pending" @click="openItem(item, false)" />
                                <Button text rounded severity="danger" icon="pi pi-trash" :aria-label="item.name + ' 삭제'"
                                    :disabled="saving || item.pending" @click="openItem(item, true)" />
                            </template>
                        </li>
                    </ul>
                </section>
            </div>
        </template>

        <Dialog :visible="!!selected" modal :closable="!saving" :header="deleting ? '준비물 삭제' : '준비물 수정'"
            class="w-[28rem] max-w-[94vw]" @update:visible="selected = null; error = ''">
            <form v-if="selected" class="flex flex-col gap-4" @submit.prevent="save">
                <p v-if="deleting" class="break-all">‘{{ selected.name }}’을 삭제하면 모든 참여자의 체크 기록도 사라져요. 삭제할까요?</p>
                <template v-else>
                    <select v-model="edit.category" aria-label="분류 변경" :class="fieldClass" :disabled="saving">
                        <option v-for="(label, key) in packingCategories" :key="key" :value="key">{{ label }}</option>
                    </select>
                    <input v-model="edit.name" aria-label="준비물 이름 변경" :class="fieldClass" required maxlength="80" :disabled="saving" />
                </template>
                <p v-if="error" role="alert" class="text-red-500">{{ error }}</p>
                <div class="flex justify-end gap-2">
                    <Button type="button" label="취소" severity="secondary" :disabled="saving" @click="selected = null; error = ''" />
                    <Button type="submit" :label="deleting ? '삭제' : '저장'" :severity="deleting ? 'danger' : 'primary'"
                        :loading="saving" :disabled="saving || (!deleting && !edit.name.trim())" />
                </div>
            </form>
        </Dialog>
    </section>
</template>

<style scoped>
input, progress {
    accent-color: var(--p-primary-color);
}
</style>
