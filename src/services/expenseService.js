import { addDoc, collection, doc, onSnapshot, orderBy, query, runTransaction, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@/firebase';
import { toRoomRecord } from '../adapters/firestoreRecord.mjs';
import { checkExpenseVersion, expenseFields } from '../utils/expenses.mjs';

function expenses({ roomId, uid, scope }) {
    if (!uid || auth.currentUser?.uid !== uid) throw new Error('다시 로그인해 주세요.');
    if (scope === 'personal') return collection(db, 'rooms', roomId, 'personal', uid, 'expenses');
    if (scope === 'shared') return collection(db, 'rooms', roomId, 'expenses');
    throw new Error('가계부 종류를 확인해 주세요.');
}

export function subscribeExpenses(ledger, onChange, onError) {
    return onSnapshot(query(expenses(ledger), orderBy('updatedAt', 'desc')), { includeMetadataChanges: true }, snapshot => {
        if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
            onChange(snapshot.docs.map(toRoomRecord));
        }
    }, onError);
}

export function createExpense(ledger, draft) {
    if (!auth.currentUser) throw new Error('다시 로그인해 주세요.');
    return addDoc(expenses(ledger), {
        ...expenseFields(draft),
        createdBy: ledger.uid,
        version: 1,
        updatedAt: serverTimestamp()
    });
}

export function changeExpense(ledger, original, draft) {
    const ref = doc(expenses(ledger), original.id);
    const fields = draft === null ? null : expenseFields(draft);
    return runTransaction(db, async transaction => {
        checkExpenseVersion(original, (await transaction.get(ref)).data());
        if (!fields) transaction.delete(ref);
        else transaction.update(ref, { ...fields, version: original.version + 1, updatedAt: serverTimestamp() });
    });
}
