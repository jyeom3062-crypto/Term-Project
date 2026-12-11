import { validCandidateIds } from '../utils/candidatePoll.mjs';
import { getPollStreams } from '../realtime/pollStreams.mjs';
import {
    addDoc,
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

function requireUser() {
    const user = auth.currentUser;

    if (!user) {
        throw new Error('로그인이 필요합니다.');
    }

    return user;
}

function pollError(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
}

export function pollErrorMessage(error) {
    if (error.code === 'permission-denied') {
        return '권한이 없거나 투표가 마감되었습니다. 방 참여 여부와 최신 상태를 확인해 주세요.';
    }

    if (!error.code || error.code.startsWith('poll/')) {
        return error.message;
    }

    return '요청을 처리하지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.';
}

export async function createPoll(roomId, input) {
    const user = requireUser();
    const question = String(input.question ?? '').trim();

    if (!question || question.length > 120) {
        throw new Error('질문을 1~120자로 입력해 주세요.');
    }

    if (!Array.isArray(input.options)) {
        throw new Error('선택지를 입력해 주세요.');
    }

    const options = input.options.map((value) =>
        String(value ?? '').trim()
    );

    if (options.length < 2 || options.length > 5) {
        throw new Error('선택지는 2~5개로 만들어 주세요.');
    }

    if (options.some((value) => !value || value.length > 80)) {
        throw new Error('각 선택지를 1~80자로 입력해 주세요.');
    }

    if (new Set(options).size !== options.length) {
        throw new Error('중복된 선택지가 있습니다.');
    }

    const ids = input.sourcePostIds;
    if (ids != null && !validCandidateIds(ids, options.length)) {
        throw new Error('서로 다른 후보 글을 2~5개 선택해 주세요.');
    }
    return addDoc(collection(db, 'rooms', roomId, 'polls'), {
        ...(ids == null ? {} : { sourcePostIds: ids }),
        question,
        options,
        status: 'open',
        createdBy: user.uid,
        createdAt: serverTimestamp()
    });
}

export async function castVote(roomId, pollId, choice) {
    const user = requireUser();
    const pollRef = doc(db, 'rooms', roomId, 'polls', pollId);
    const voteRef = doc(pollRef, 'votes', user.uid);

    await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(pollRef);

        if (!snapshot.exists()) {
            throw pollError('poll/missing', '투표가 존재하지 않습니다.');
        }

        const poll = snapshot.data();

        if (poll.status !== 'open') {
            throw pollError('poll/closed', '이미 마감된 투표입니다.');
        }

        if (
            !Number.isInteger(choice) ||
            choice < 0 ||
            choice >= poll.options.length
        ) {
            throw pollError('poll/invalid-choice', '올바른 선택지를 골라 주세요.');
        }

        transaction.set(voteRef, {
            choice,
            updatedAt: serverTimestamp()
        });
    });
}

export async function closePoll(roomId, pollId) {
    const user = requireUser();
    const pollRef = doc(db, 'rooms', roomId, 'polls', pollId);

    await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(pollRef);

        if (!snapshot.exists()) {
            throw pollError('poll/missing', '투표가 존재하지 않습니다.');
        }

        const poll = snapshot.data();

        if (poll.createdBy !== user.uid) {
            throw pollError(
                'poll/forbidden',
                '투표를 만든 사람만 마감할 수 있습니다.'
            );
        }

        if (poll.status === 'closed') return;

        transaction.update(pollRef, {
            status: 'closed'
        });
    });
}

function subscribeConfirmed(target, onChange, onError) {
    return onSnapshot(
        target,
        { includeMetadataChanges: true },
        (snapshot) => {
            // 서버에서 확인된 결과만 표시한다.
            if (
                snapshot.metadata.fromCache ||
                snapshot.metadata.hasPendingWrites
            ) {
                return;
            }

            onChange(
                snapshot.docs.map((document) => ({
                    ...document.data(),
                    id: document.id
                }))
            );
        },
        onError
    );
}

export function subscribePolls(roomId, onChange, onError) {
    const pollsQuery = query(
        collection(db, 'rooms', roomId, 'polls'),
        orderBy('createdAt', 'desc'),
        limit(20)
    );

    const uid = auth.currentUser?.uid;
    if (!uid) {
        onError(Object.assign(new Error('로그인이 필요합니다.'), { code: 'permission-denied' }));
        return () => {};
    }

    return getPollStreams().subscribe(
        uid, roomId,
        (publish, fail) => subscribeConfirmed(pollsQuery, publish, fail),
        onChange, onError
    );
}

export function subscribeVotes(roomId, pollId, onChange, onError) {
    const votesRef = collection(
        db, 'rooms', roomId, 'polls', pollId, 'votes'
    );

    return subscribeConfirmed(votesRef, onChange, onError);
}