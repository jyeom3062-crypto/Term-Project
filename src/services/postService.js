import { validRoomPhotos } from '../utils/roomContent.mjs';
import { toRoomRecord } from '../adapters/firestoreRecord.mjs';
import {
    addDoc,
    collection,
    deleteField,
    doc,
    getDoc,
    limit,
    onSnapshot,
    orderBy,
    query,
    runTransaction,
    serverTimestamp
} from 'firebase/firestore';

import { auth, db } from '@/firebase';

export const POST_CATEGORIES = Object.freeze({
    place: '관광',
    food: '맛집',
    stay: '숙소',
    transport: '교통',
    other: '기타'
});

function requireUser() {
    if (!auth.currentUser) {
        throw new Error('로그인이 필요합니다.');
    }

    return auth.currentUser;
}

function validatedInput(input) {
    const title = input.title.trim();
    const content = input.content.trim();
    const category = input.category;

    if (!title || title.length > 100) {
        throw new Error('제목을 1~100자로 입력해 주세요.');
    }

    if (input.photo && !validRoomPhotos(input.photo)) throw new Error('첨부 사진을 확인해 주세요.');
    if ((!content && !input.photo) || content.length > 5000) {
        throw new Error('내용을 5,000자 이내로 입력하거나 사진을 첨부해 주세요.');
    }

    if (!Object.hasOwn(POST_CATEGORIES, category)) {
        throw new Error('올바른 분류를 선택해 주세요.');
    }

    return { title, content, category };
}

function postError(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
}

function assertEditable(snapshot, uid, expectedVersion) {
    if (!snapshot.exists()) {
        throw postError(
            'post/deleted',
            '이미 삭제된 게시글입니다.'
        );
    }

    const post = snapshot.data();

    if (post.createdBy !== uid) {
        throw postError(
            'post/forbidden',
            '작성자만 수정하거나 삭제할 수 있습니다.'
        );
    }

    if (
        !Number.isSafeInteger(expectedVersion)
        || expectedVersion < 0
        || (post.version ?? 0) !== expectedVersion
    ) {
        throw postError(
            'post/conflict',
            '다른 창에서 게시글이 변경되었습니다. 최신 내용을 확인해 주세요.'
        );
    }
}

export async function createPost(roomId, input) {
    const user = requireUser();
    const fields = validatedInput(input);

    const result = await addDoc(
        collection(db, 'rooms', roomId, 'posts'),
        {
            ...fields,
            ...(input.photo ? { photo: input.photo } : {}),
            createdBy: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            version: 1
        }
    );

    return result.id;
}

export async function updatePost(
    roomId,
    postId,
    input,
    expectedVersion
) {
    const user = requireUser();
    const fields = validatedInput(input);
    const reference = doc(db, 'rooms', roomId, 'posts', postId);

    await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(reference);

        assertEditable(snapshot, user.uid, expectedVersion);

        transaction.update(reference, {
            ...fields,
            ...(input.photo === undefined ? {} : { photo: input.photo || deleteField() }),
            updatedAt: serverTimestamp(),
            version: expectedVersion + 1
        });
    });
}

export async function deletePost(roomId, postId, expectedVersion) {
    const user = requireUser();
    const reference = doc(db, 'rooms', roomId, 'posts', postId);

    await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(reference);

        assertEditable(snapshot, user.uid, expectedVersion);

        const roomRef = doc(db, 'rooms', roomId);
        const room = await transaction.get(roomRef);
        if (room.data()?.pinnedPostId === postId) {
            transaction.update(roomRef, { pinnedPostId: deleteField() });
        }
        transaction.delete(reference);
    });
}

export function subscribeNoticePost(roomId, postId, onChange, onError) {
    const post = doc(db, 'rooms', roomId, 'posts', postId);
    return onSnapshot(post, { includeMetadataChanges: true }, snapshot => {
        if (snapshot.metadata.fromCache) return;
        onChange(snapshot.exists() ? toRoomRecord(snapshot) : null);
    }, onError);
}

export async function getRoomPost(roomId, postId) {
    const snapshot = await getDoc(doc(db, 'rooms', roomId, 'posts', postId));
    return snapshot.exists() ? toRoomRecord(snapshot) : null;
}

export function subscribePosts(roomId, onChange, onError) {
    const postsQuery = query(
        collection(db, 'rooms', roomId, 'posts'),
        orderBy('createdAt', 'desc'),
        limit(50)
    );

    return onSnapshot(
        postsQuery,
        { includeMetadataChanges: true },
        (snapshot) => {
            if (snapshot.metadata.fromCache) return;

            const posts = snapshot.docs.map(toRoomRecord);

            onChange(posts);
        },
        onError
    );
}