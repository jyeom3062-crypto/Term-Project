export function toRoomRecord(snapshot) {
    return {
        ...snapshot.data(),
        id: snapshot.id,
        pending: snapshot.metadata.hasPendingWrites
    };
}
