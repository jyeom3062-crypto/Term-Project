import {
    addDoc,
    collection,
    onSnapshot,
    serverTimestamp
} from 'firebase/firestore';

import { auth, db } from '@/firebase';

function validateDate(value) {
    if (!/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/.test(value)) {
        return false;
    }

    const parsed = new Date(`${value}T00:00:00Z`);

    return !Number.isNaN(parsed.getTime())
        && parsed.toISOString().slice(0, 10) === value;
}

export async function createSchedule(roomId, input) {
    const user = auth.currentUser;

    if (!user) {
        throw new Error('로그인이 필요합니다.');
    }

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

    const result = await addDoc(
        collection(db, 'rooms', roomId, 'schedules'),
        {
            title,
            date,
            time,
            place,
            note,
            createdBy: user.uid,
            createdAt: serverTimestamp()
        }
    );

    return result.id;
}

export function subscribeSchedules(roomId, onChange, onError) {
    return onSnapshot(
        collection(db, 'rooms', roomId, 'schedules'),
        { includeMetadataChanges: true },
        (snapshot) => {
            // 서버에서 접근 권한을 확인한 결과부터 표시한다.
            if (snapshot.metadata.fromCache) return;

            const schedules = snapshot.docs.map((document) => ({
                ...document.data(),
                id: document.id,
                pending: document.metadata.hasPendingWrites
            }));

            schedules.sort((a, b) =>
                a.date.localeCompare(b.date)
                || a.time.localeCompare(b.time)
                || a.id.localeCompare(b.id)
            );

            onChange(schedules);
        },
        onError
    );
}