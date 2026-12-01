import {
    addDoc,
    collection,
    onSnapshot,
    query,
    serverTimestamp,
    where
} from 'firebase/firestore';

import { auth, db } from '@/firebase';

export async function createRoom(name, destination) {
    const user = auth.currentUser;

    if (!user) {
        throw new Error('로그인이 필요합니다.');
    }

    const roomName = name.trim();
    const travelDestination = destination.trim();

    if (!roomName || roomName.length > 50) {
        throw new Error('방 이름을 1~50자로 입력해 주세요.');
    }

    if (!travelDestination || travelDestination.length > 50) {
        throw new Error('여행지를 1~50자로 입력해 주세요.');
    }

    const room = await addDoc(collection(db, 'rooms'), {
        name: roomName,
        destination: travelDestination,
        ownerId: user.uid,
        memberIds: [user.uid],
        createdAt: serverTimestamp()
    });

    return room.id;
}

export function subscribeMyRooms(uid, onChange, onError) {
    const roomsQuery = query(
        collection(db, 'rooms'),
        where('memberIds', 'array-contains', uid)
    );

    return onSnapshot(
        roomsQuery,
        { includeMetadataChanges: true },
        (snapshot) => {
            const rooms = snapshot.docs.map((document) => ({
                ...document.data(),
                id: document.id,
                pending: document.metadata.hasPendingWrites
            }));

            rooms.sort((a, b) => {
                const aTime = a.createdAt?.toMillis() ?? 0;
                const bTime = b.createdAt?.toMillis() ?? 0;

                return bTime - aTime || a.id.localeCompare(b.id);
            });

            onChange(rooms);
        },
        onError
    );
}