import {
    addDoc,
    collection,
    limit,
    onSnapshot,
    orderBy,
    query,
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

export async function createPost(roomId, input) {
    const user = auth.currentUser;

    if (!user) {
        throw new Error('로그인이 필요합니다.');
    }

    const title = input.title.trim();
    const content = input.content.trim();
    const category = input.category;

    if (!title || title.length > 100) {
        throw new Error('제목을 1~100자로 입력해 주세요.');
    }

    if (!content || content.length > 5000) {
        throw new Error('내용을 1~5,000자로 입력해 주세요.');
    }

    if (!Object.hasOwn(POST_CATEGORIES, category)) {
        throw new Error('올바른 분류를 선택해 주세요.');
    }

    const result = await addDoc(
        collection(db, 'rooms', roomId, 'posts'),
        {
            title,
            content,
            category,
            createdBy: user.uid,
            createdAt: serverTimestamp()
        }
    );

    return result.id;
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
            // 서버 응답으로 접근 권한을 확인한 뒤 표시한다.
            if (snapshot.metadata.fromCache) return;

            const posts = snapshot.docs.map((document) => ({
                ...document.data(),
                id: document.id,
                pending: document.metadata.hasPendingWrites
            }));

            onChange(posts);
        },
        onError
    );
}