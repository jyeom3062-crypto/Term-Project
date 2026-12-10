import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoomJoinFacade } from '../src/services/roomJoinFacade.mjs';

const room = 'aB123456789012345678';
const token = 'abcdef012345abcdef012345';
const code = room + '.' + token;
const user = () => ({ uid: 'traveler' });

test('방 ID 대소문자는 보존하고 토큰은 대문자로 정규화해 한 번만 저장한다', async () => {
    const calls = [];
    const join = createRoomJoinFacade(user, (...args) => calls.push(args));
    assert.equal(await join('  ' + code + '\n'), room);
    assert.deepEqual(calls, [[room, 'traveler', 'traveler:' + token.toUpperCase()]]);
});

test('잘렸거나 형식이 다른 코드는 저장하기 전에 거절한다', async () => {
    const join = createRoomJoinFacade(user, assert.fail);
    for (const invalid of ['', code.slice(1), code + 'A', code.replace('.', '-'), code.slice(0, -1) + 'Z']) {
        await assert.rejects(join(invalid), /초대 코드 전체/);
    }
});

test('로그인 검사가 실패하면 코드 처리와 쓰기를 중단한다', async () => {
    const error = new Error('로그인이 필요합니다.');
    const join = createRoomJoinFacade(() => { throw error; }, assert.fail);
    await assert.rejects(join(''), e => e === error);
});

test('저장 실패가 뒤늦게 도착해도 성공으로 처리하지 않는다', async () => {
    let rejectWrite;
    const error = Object.assign(new Error('forbidden'), { code: 'permission-denied' });
    const join = createRoomJoinFacade(user, () => new Promise((_, reject) => { rejectWrite = reject; }));
    const result = join(code);
    rejectWrite(error);
    await assert.rejects(result, e => e === error);
});
