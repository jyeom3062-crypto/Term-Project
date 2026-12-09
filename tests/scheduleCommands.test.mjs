import test from 'node:test';
import assert from 'node:assert/strict';
import { UpdateScheduleCommand, DeleteScheduleCommand } from '../src/commands/scheduleCommands.mjs';

test('수정 요청은 실행 전까지 저장하지 않고 요청 당시 입력과 버전을 사용한다', async () => {
    const calls = [];
    const target = { id: 'schedule-A', version: 2 };
    const form = { title: '숙소 체크인', time: '15:00' };
    const command = new UpdateScheduleCommand(
        async (...args) => { calls.push(args); }, 'room-A', target, form
    );
    form.time = '16:00';
    target.version = 3;
    assert.equal(calls.length, 0);
    await command.execute();
    assert.deepEqual(calls, [['room-A', 'schedule-A', { title: '숙소 체크인', time: '15:00' }, 2]]);
});

test('삭제 요청은 원래 선택한 일정과 구버전 문서의 기준값 0을 전달한다', async () => {
    const target = { id: 'schedule-A', version: 0 };
    const calls = [];
    const command = new DeleteScheduleCommand(
        async (...args) => { calls.push(args); }, 'room-A', target
    );
    target.id = 'schedule-B';
    target.version = 1;
    await command.execute();
    assert.deepEqual(calls, [['room-A', 'schedule-A', 0]]);
});

test('서비스의 충돌 및 삭제 오류를 다이얼로그에 그대로 전달한다', async () => {
    for (const [Command, code] of [
        [UpdateScheduleCommand, 'schedule/conflict'],
        [DeleteScheduleCommand, 'schedule/deleted']
    ]) {
        const error = Object.assign(new Error(code), { code });
        const command = new Command(async () => { throw error; }, 'room-A', { id: 'A', version: 1 }, {});
        await assert.rejects(command.execute(), thrown => thrown === error);
    }
});
