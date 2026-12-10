function parseInvite(rawCode) {
    const code = rawCode.trim();

    const matched = code.match(
        /^([A-Za-z0-9]{20})\.([A-Fa-f0-9]{24})$/
    );

    if (!matched) {
        throw new Error('초대 코드 전체를 정확히 붙여 넣어 주세요.');
    }

    const roomId = matched[1];
    const token = matched[2].toUpperCase();

    return { roomId, token };
}

export function createRoomJoinFacade(requireUser, writeMembership) {
    return async function joinRoomByCode(rawCode) {
        const { uid } = requireUser();
        const { roomId, token } = parseInvite(rawCode);
        await writeMembership(roomId, uid, `${uid}:${token}`);
        return roomId;
    };
}
