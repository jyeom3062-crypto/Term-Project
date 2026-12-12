import { addDoc, collection, doc, onSnapshot, orderBy, query, runTransaction, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@/firebase';
import { toRoomRecord } from '../adapters/firestoreRecord.mjs';
import { checkVersion, noteFields } from '../utils/notes.mjs';

function notes(roomId) {
    return collection(db, 'rooms', roomId, 'notes');
}

export function subscribeNotes(roomId, onChange, onError) {
    return onSnapshot(query(notes(roomId), orderBy('updatedAt', 'desc')), { includeMetadataChanges: true }, snapshot => {
        if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
            onChange(snapshot.docs.map(toRoomRecord));
        }
    }, onError);
}

export function createNote(roomId, draft) {
    if (!auth.currentUser) throw new Error('다시 로그인해 주세요.');
    return addDoc(notes(roomId), {
        ...noteFields(draft.title, draft.body),
        createdBy: auth.currentUser.uid,
        version: 1,
        updatedAt: serverTimestamp()
    });
}

export function changeNote(roomId, original, draft) {
    const ref = doc(notes(roomId), original.id);
    const fields = draft === null ? null : noteFields(draft.title, draft.body);
    return runTransaction(db, async transaction => {
        checkVersion(original, (await transaction.get(ref)).data());
        if (!fields) transaction.delete(ref);
        else transaction.update(ref, { ...fields, version: original.version + 1, updatedAt: serverTimestamp() });
    });
}
