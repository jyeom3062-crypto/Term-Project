import { UpdateScheduleCommand, DeleteScheduleCommand } from './scheduleCommands.mjs';

class RoomEditor {
    constructor(update, remove) {
        this.update = update;
        this.remove = remove;
    }

    submit(action, roomId, target, form) {
        if (action !== 'edit' && action !== 'delete') {
            throw new Error('지원하지 않는 작업입니다.');
        }
        const command = this.createCommand(action, roomId, target, form);
        return command.execute();
    }

    createCommand() {
        throw new Error('편집기가 createCommand를 구현해야 합니다.');
    }
}

export class ScheduleEditor extends RoomEditor {
    createCommand(action, roomId, target, form) {
        return action === 'edit'
            ? new UpdateScheduleCommand(this.update, roomId, target, form)
            : new DeleteScheduleCommand(this.remove, roomId, target);
    }
}

export class PostEditor extends RoomEditor {
    createCommand(action, roomId, { id, version }, form) {
        if (action === 'delete') {
            return { execute: () => this.remove(roomId, id, version) };
        }

        const fields = { ...form };
        return { execute: () => this.update(roomId, id, fields, version) };
    }
}
