import test from 'node:test';
import assert from 'node:assert/strict';
import { PostEditor, ScheduleEditor } from '../src/commands/roomEditor.mjs';

for (const [label, Editor, form] of [
    ['일정', ScheduleEditor, { title: '체크인', time: '15:00' }],
    ['게시글', PostEditor, { category: 'food', title: '점심', content: '라멘' }]
]) {
    test(label + ' 편집기가 수정과 삭제를 올바른 서비스로 전달한다', async () => {
        const calls = [];
        const editor = new Editor(
            async (...args) => calls.push(['update', ...args]),
            async (...args) => calls.push(['delete', ...args])
        );
        const target = { id: 'item', version: 0 };
        await editor.submit('edit', 'room', target, form);
        await editor.submit('delete', 'room', target, form);
        assert.deepEqual(calls, [
            ['update', 'room', 'item', form, 0],
            ['delete', 'room', 'item', 0]
        ]);
        assert.notEqual(calls[0][3], form);
    });
}

test('알 수 없는 작업이 삭제로 처리되지 않는다', () => {
    const editor = new PostEditor(assert.fail, assert.fail);
    assert.throws(() => editor.submit('unknown', 'r', { id: 'p', version: 1 }, {}), /지원하지 않는/);
});

test('게시글 권한 오류가 호출자에게 그대로 전달된다', async () => {
    const error = Object.assign(new Error('작성자만 수정할 수 있습니다.'), { code: 'post/forbidden' });
    const editor = new PostEditor(async () => { throw error; }, assert.fail);
    await assert.rejects(editor.submit('edit', 'r', { id: 'p', version: 1 }, {}), e => e === error);
});
