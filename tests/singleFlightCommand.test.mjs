import test from 'node:test';
import assert from 'node:assert/strict';
import { SingleFlightCommand } from '../src/commands/SingleFlightCommand.mjs';

test('연속 제출은 같은 실행 결과를 공유하고 완료 후에는 새 실행을 허용한다', async () => {
    let calls = 0;
    let finish;
    const command = new SingleFlightCommand({
        execute() {
            calls++;
            return new Promise(resolve => { finish = resolve; });
        }
    });
    const first = command.execute();
    assert.equal(command.execute(), first);
    await Promise.resolve();
    assert.equal(command.execute(), first);
    assert.equal(calls, 1);
    finish('saved');
    assert.equal(await first, 'saved');

    const next = command.execute();
    await Promise.resolve();
    assert.equal(calls, 2);
    finish('updated');
    assert.equal(await next, 'updated');
});

for (const asynchronous of [true, false]) {
    test(`${asynchronous ? '비동기 실패' : '동기 예외'} 후 같은 커맨드를 재시도할 수 있다`, async () => {
        const error = new Error('failed');
        let calls = 0;
        const command = new SingleFlightCommand({
            execute() {
                if (++calls > 1) return 'recovered';
                if (asynchronous) return Promise.reject(error);
                throw error;
            }
        });
        const first = command.execute();
        assert.equal(command.execute(), first);
        await assert.rejects(first, reason => reason === error);
        assert.equal(await command.execute(), 'recovered');
        assert.equal(calls, 2);
    });
}
