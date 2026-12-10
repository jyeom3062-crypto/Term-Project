<script setup>
import { ref, watch } from 'vue';
import { subscribePolls } from '@/services/pollService';

const props = defineProps({
    roomId: { type: String, required: true },
    currentUid: { type: String, required: true }
});
const count = ref(null);

watch([() => props.roomId, () => props.currentUid], ([roomId, uid], _, onCleanup) => {
    count.value = null;
    if (!roomId || !uid) return;
    const stop = subscribePolls(roomId, rows => {
        count.value = rows.filter(poll => poll.status === 'open').length;
    }, () => { count.value = null; });
    onCleanup(stop);
}, { immediate: true });
</script>

<template>
    <span v-if="count !== null" class="ml-1 text-sm text-muted-color">
        (최근 20개 중 진행 {{ count }})
    </span>
</template>
