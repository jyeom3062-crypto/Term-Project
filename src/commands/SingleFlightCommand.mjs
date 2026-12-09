// 같은 인스턴스에서 진행 중인 실행은 하나의 Promise를 공유한다.
export class SingleFlightCommand {
    #pending = null;

    constructor(command) {
        this.command = command;
    }

    execute() {
        if (!this.#pending) {
            this.#pending = Promise.resolve()
                .then(() => this.command.execute())
                .finally(() => { this.#pending = null; });
        }
        return this.#pending;
    }
}
