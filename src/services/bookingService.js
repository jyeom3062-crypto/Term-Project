import { addDoc, collection, doc, onSnapshot, orderBy, query, runTransaction, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@/firebase';
import { toRoomRecord } from '../adapters/firestoreRecord.mjs';
import { checkBookingVersion, bookingFields } from '../utils/bookings.mjs';

function bookings(roomId) {
    return collection(db, 'rooms', roomId, 'bookings');
}

export function subscribeBookings(roomId, onChange, onError) {
    return onSnapshot(query(bookings(roomId), orderBy('updatedAt', 'desc')), { includeMetadataChanges: true }, snapshot => {
        if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
            onChange(snapshot.docs.map(toRoomRecord));
        }
    }, onError);
}

export function createBooking(roomId, draft) {
    if (!auth.currentUser) throw new Error('다시 로그인해 주세요.');
    return addDoc(bookings(roomId), {
        ...bookingFields(draft),
        createdBy: auth.currentUser.uid,
        version: 1,
        updatedAt: serverTimestamp()
    });
}

export function changeBooking(roomId, original, draft) {
    const ref = doc(bookings(roomId), original.id);
    const fields = draft === null ? null : bookingFields(draft);
    return runTransaction(db, async transaction => {
        checkBookingVersion(original, (await transaction.get(ref)).data());
        if (!fields) transaction.delete(ref);
        else transaction.update(ref, { ...fields, version: original.version + 1, updatedAt: serverTimestamp() });
    });
}
