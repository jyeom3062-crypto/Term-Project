import { validRoomPhotos } from '../utils/roomContent.mjs';
import {
    collection,
    doc,
    limit,
    onSnapshot,
    orderBy,
    query,
    runTransaction,
    serverTimestamp
} from 'firebase/firestore';

import { auth, db } from '@/firebase';

export async function createComment(roomId, postId, rawContent, photo = '') {
    const user = auth.currentUser;

    if (!user) {
        throw new Error('로그인이 필요합니다.');
    }

    const content = rawContent.trim();

    if (photo && !validRoomPhotos(photo)) throw new Error('첨부 사진을 확인해 주세요.');
    if ((!content && !photo) || content.length > 1000) {
        throw new Error('댓글을 1,000자 이내로 입력하거나 사진을 첨부해 주세요.');
    }

    const postRef = doc(db, 'rooms', roomId, 'posts', postId);

    // 트랜잭션이 재시도되어도 같은 댓글 ID를 사용한다.
    const commentRef = doc(collection(postRef, 'comments'));

    await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(postRef);

        if (!snapshot.exists()) {
            const error = new Error(
                '게시글이 삭제되어 댓글을 등록할 수 없습니다.'
            );
            error.code = 'comment/post-deleted';
            throw error;
        }

        transaction.set(commentRef, {
            content,
            ...(photo ? { photo } : {}),
            createdBy: user.uid,
            createdAt: serverTimestamp()
        });
    });

    return commentRef.id;
}

export function subscribeComments(roomId, postId, onChange, onError) {
    const commentsQuery = query(
        collection(db, 'rooms', roomId, 'posts', postId, 'comments'),
        orderBy('createdAt', 'desc'),
        limit(50)
    );

    return onSnapshot(
        commentsQuery,
        { includeMetadataChanges: true },
        (snapshot) => {
            if (snapshot.metadata.fromCache) return;

            const comments = snapshot.docs.map((document) => ({
                ...document.data(),
                id: document.id,
                pending: document.metadata.hasPendingWrites
            }));

            // 최근 50개를 가져온 뒤 화면에서는 작성순으로 표시한다.
            onChange(comments.reverse());
        },
        onError
    );
}