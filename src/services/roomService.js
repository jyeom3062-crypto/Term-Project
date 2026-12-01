import {
    addDoc,
    arrayUnion,
    collection,
    doc,
    onSnapshot,
    query,
    runTransaction,
    serverTimestamp,
    updateDoc,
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

function requireUser() {
    const user = auth.currentUser;

    if (!user) {
        throw new Error('로그인이 필요합니다.');
    }

    return user;
}

function generateInviteToken() {
    const bytes = crypto.getRandomValues(new Uint8Array(12));

    return Array.from(bytes, (byte) =>
        byte.toString(16).padStart(2, '0')
    ).join('').toUpperCase();
}

export async function issueRoomInvite(roomId) {
    const user = requireUser();
    const roomRef = doc(db, 'rooms', roomId);
    const newToken = generateInviteToken();

    return runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(roomRef);

        if (!snapshot.exists()) {
            throw new Error('방을 찾을 수 없습니다.');
        }

        const room = snapshot.data();

        if (room.ownerId !== user.uid) {
            throw new Error('방장만 초대 코드를 발급할 수 있습니다.');
        }

        if (room.inviteToken) {
            return `${roomId}.${room.inviteToken}`;
        }

        transaction.update(roomRef, {
            inviteToken: newToken
        });

        return `${roomId}.${newToken}`;
    });
}

export async function joinRoomByCode(rawCode) {
    const user = requireUser();
    const code = rawCode.trim();

    const matched = code.match(
        /^([A-Za-z0-9]{20})\.([A-Fa-f0-9]{24})$/
    );

    if (!matched) {
        throw new Error('초대 코드 전체를 정확히 붙여 넣어 주세요.');
    }

    const roomId = matched[1];
    const token = matched[2].toUpperCase();

    await updateDoc(doc(db, 'rooms', roomId), {
        memberIds: arrayUnion(user.uid),
        joinProof: `${user.uid}:${token}`
    });

    return roomId;
}

export function subscribeRoom(roomId, onChange, onError) {
    const roomRef = doc(db, 'rooms', roomId);

    return onSnapshot(
        roomRef,
        { includeMetadataChanges: true },
        (snapshot) => {
            // 서버 응답을 받은 뒤 방 정보를 표시한다.
            if (snapshot.metadata.fromCache) return;

            if (!snapshot.exists()) {
                onChange(null);
                return;
            }

            onChange({
                ...snapshot.data(),
                id: snapshot.id
            });
        },
        onError
    );
}