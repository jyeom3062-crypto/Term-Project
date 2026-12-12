import {
    addDoc, collection, deleteField, doc, FieldPath, onSnapshot,
    orderBy, query, runTransaction, serverTimestamp, updateDoc
} from 'firebase/firestore';
import { auth, db } from '@/firebase';
import { toRoomRecord } from '../adapters/firestoreRecord.mjs';
import { packingFields } from '../utils/packing.mjs';

function packingList(roomId) {
    return collection(db, 'rooms', roomId, 'packing');
}

function currentUid() {
    if (!auth.currentUser) throw new Error('로그인이 필요합니다.');
    return auth.currentUser.uid;
}

export function subscribePacking(roomId, onChange, onError) {
    const items = query(packingList(roomId), orderBy('createdAt'));
    return onSnapshot(items, { includeMetadataChanges: true }, snapshot => {
        if (!snapshot.metadata.fromCache) onChange(snapshot.docs.map(toRoomRecord));
    }, onError);
}

export function addPackingItem(roomId, category, name) {
    return addDoc(packingList(roomId), {
        ...packingFields(category, name),
        createdAt: serverTimestamp(),
        createdBy: currentUid(),
        packedBy: {}
    });
}

export function markPacked(roomId, id, packed) {
    // 서로 다른 참여자의 체크가 동시에 저장돼도 각자의 필드만 갱신한다.
    const field = new FieldPath('packedBy', currentUid());
    return updateDoc(doc(packingList(roomId), id), field, packed ? true : deleteField());
}

export function changePackingItem(roomId, original, replacement) {
    const ref = doc(packingList(roomId), original.id);
    const fields = replacement && packingFields(replacement.category, replacement.name);
    return runTransaction(db, async transaction => {
        const item = (await transaction.get(ref)).data();
        if (!item) throw new Error('이미 삭제된 준비물입니다.');
        if (item.name !== original.name || item.category !== original.category) {
            throw new Error('준비물이 변경되었습니다. 최신 목록에서 다시 시도해 주세요.');
        }
        if (fields) transaction.update(ref, fields);
        else transaction.delete(ref);
    });
}
