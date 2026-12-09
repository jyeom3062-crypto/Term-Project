export class UpdateScheduleCommand {
    constructor(updateSchedule, roomId, target, form) {
        this.updateSchedule = updateSchedule;
        this.roomId = roomId;
        this.scheduleId = target.id;
        this.version = target.version;
        this.fields = { ...form };
    }

    execute() {
        return this.updateSchedule(this.roomId, this.scheduleId, this.fields, this.version);
    }
}

export class DeleteScheduleCommand {
    constructor(deleteSchedule, roomId, target) {
        this.deleteSchedule = deleteSchedule;
        this.roomId = roomId;
        this.scheduleId = target.id;
        this.version = target.version;
    }

    execute() {
        return this.deleteSchedule(this.roomId, this.scheduleId, this.version);
    }
}
