import test from 'node:test';
import assert from 'node:assert/strict';
import { getPollStreams } from '../src/realtime/pollStreams.mjs';

function source() {
    const connections = [];
    const start = (publish, fail) => {
        const connection = { publish, fail, closed: 0 };
        connections.push(connection);
        return () => { connection.closed++; };
    };
    return { connections, start };
}

test('앱에서 같은 관리자 인스턴스를 얻는다', () => {
    assert.equal(getPollStreams(), getPollStreams());
});

test('늦게 참여한 옵저버에 현재 목록을 전달하고 마지막 해제 때 연결을 닫는다', () => {
    const { connections, start } = source();
    const rowsA = [], rowsB = [];
    const manager = getPollStreams();
    const offA = manager.subscribe('A', 'room', start, rows => rowsA.push(rows), assert.fail);
    connections[0].publish([]);
    const offB = manager.subscribe('A', 'room', start, rows => rowsB.push(rows), assert.fail);
    assert.equal(connections.length, 1);
    offA();
    assert.equal(connections[0].closed, 0);
    connections[0].publish(['poll']);
    assert.deepEqual(rowsA, [[]]);
    assert.deepEqual(rowsB, [[], ['poll']]);
    offB();
    offB();
    assert.equal(connections[0].closed, 1);
});

test('계정과 방이 다르면 목록을 공유하지 않는다', () => {
    const { connections, start } = source();
    const manager = getPollStreams();
    const off = [['A', 'one'], ['B', 'one'], ['A', 'two']].map(([uid, room], i) =>
        manager.subscribe(uid, room, start, rows => assert.equal(rows[0], i), assert.fail)
    );
    assert.equal(connections.length, 3);
    connections.forEach((c, i) => c.publish([i]));
    off.forEach(stop => stop());
});

test('오류 뒤 재구독하면 이전 결과와 지연된 콜백을 무시한다', () => {
    const { connections, start } = source();
    const manager = getPollStreams();
    const received = [], errors = [];
    const subscribe = () => manager.subscribe('A', 'retry', start,
        rows => received.push(rows), err => errors.push(err));
    const old = subscribe();
    connections[0].publish([1]);
    connections[0].fail('permission-denied');
    const next = subscribe();
    old();
    connections[0].publish([2]);
    connections[1].publish([3]);
    assert.deepEqual(received, [[1], [3]]);
    assert.deepEqual(errors, ['permission-denied']);
    next();
});
