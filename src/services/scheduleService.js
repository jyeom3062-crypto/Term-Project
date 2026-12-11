import { toRoomRecord } from '../adapters/firestoreRecord.mjs';
import {
    addDoc,
    collection,
    doc,
    onSnapshot,
    runTransaction,
    serverTimestamp
} from 'firebase/firestore';

import { auth, db } from '@/firebase';

function requireUser() {
    if (!auth.currentUser) {
        throw new Error('로그인이 필요합니다.');
    }

    return auth.currentUser;
}

function validateDate(value) {
    if (!/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/.test(value)) {
        return false;
    }

    const parsed = new Date(`${value}T00:00:00Z`);

    return !Number.isNaN(parsed.getTime())
        && parsed.toISOString().slice(0, 10) === value;
}

function validatedInput(input) {
    const title = input.title.trim();
    const date = input.date;
    const time = input.time;
    const place = input.place.trim();
    const note = input.note.trim();

    if (!title || title.length > 80) {
        throw new Error('일정 제목을 1~80자로 입력해 주세요.');
    }

    if (!validateDate(date)) {
        throw new Error('올바른 날짜를 입력해 주세요.');
    }

    if (!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time)) {
        throw new Error('올바른 시간을 입력해 주세요.');
    }

    if (place.length > 100) {
        throw new Error('장소는 100자 이내로 입력해 주세요.');
    }

    if (note.length > 1000) {
        throw new Error('메모는 1,000자 이내로 입력해 주세요.');
    }

    return { title, date, time, place, note };
}

function scheduleError(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
}

function assertVersion(snapshot, expectedVersion) {
    if (!snapshot.exists()) {
        throw scheduleError(
            'schedule/deleted',
            '이미 삭제된 일정입니다.'
        );
    }

    const version = snapshot.data().version ?? 0;

    if (
        !Number.isSafeInteger(expectedVersion)
        || expectedVersion < 0
        || version !== expectedVersion
    ) {
        throw scheduleError(
            'schedule/conflict',
            '다른 참여자가 일정을 변경했습니다. 최신 내용을 확인해 주세요.'
        );
    }
}

export async function createSchedule(roomId, input) {
    const user = requireUser();
    const fields = validatedInput(input);

    const schedules = collection(db, 'rooms', roomId, 'schedules');
    const record = {
        ...fields,
        ...(input.sourcePostId ? { sourcePostId: input.sourcePostId } : {}),
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
        version: 1
    };
    if (!input.sourcePollId) return (await addDoc(schedules, record)).id;

    const target = doc(schedules, 'poll-' + input.sourcePollId);
    await runTransaction(db, async transaction => {
        if ((await transaction.get(target)).exists()) {
            throw scheduleError('schedule/already-linked', '이미 확정된 투표입니다. 투표 탭에서 확정 일정을 확인해 주세요.');
        }
        transaction.set(target, {
            ...record, sourcePollId: input.sourcePollId, sourceChoice: input.sourceChoice
        });
    });
    return target.id;
}

export async function updateSchedule(
    roomId,
    scheduleId,
    input,
    expectedVersion
) {
    const user = requireUser();
    const fields = validatedInput(input);
    const reference = doc(db, 'rooms', roomId, 'schedules', scheduleId);

    await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(reference);

        // 재시도되더라도 수정창을 처음 열었던 버전과 비교한다.
        assertVersion(snapshot, expectedVersion);

        transaction.update(reference, {
            ...fields,
            updatedBy: user.uid,
            updatedAt: serverTimestamp(),
            version: expectedVersion + 1
        });
    });
}

export async function deleteSchedule(
    roomId,
    scheduleId,
    expectedVersion
) {
    requireUser();

    const reference = doc(db, 'rooms', roomId, 'schedules', scheduleId);

    await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(reference);

        // 삭제 확인창을 연 이후 변경된 일정도 바로 삭제하지 않는다.
        assertVersion(snapshot, expectedVersion);

        transaction.delete(reference);
    });
}

export function subscribeSchedules(roomId, onChange, onError) {
    return onSnapshot(
        collection(db, 'rooms', roomId, 'schedules'),
        { includeMetadataChanges: true },
        (snapshot) => {
            if (snapshot.metadata.fromCache) return;

            onChange(snapshot.docs.map(toRoomRecord));
        },
        onError
    );
}