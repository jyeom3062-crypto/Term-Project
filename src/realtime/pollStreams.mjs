// 한 앱 인스턴스에서 방·계정별 투표 목록 리스너를 공유한다.
class PollStreams {
    #channels = new Map();

    subscribe(uid, roomId, start, onChange, onError) {
        const key = JSON.stringify([uid, roomId]);
        let channel = this.#channels.get(key);
        const observer = { onChange, onError };
        if (channel) {
            channel.observers.add(observer);
            if (channel.latest !== undefined) onChange(channel.latest);
        } else {
            channel = { observers: new Set([observer]), latest: undefined, stop: null };
            this.#channels.set(key, channel);
            const active = () => this.#channels.get(key) === channel;
            const publish = (rows) => {
                if (!active()) return;
                channel.latest = rows;
                for (const listener of [...channel.observers]) {
                    if (channel.observers.has(listener)) listener.onChange(rows);
                }
            };
            const fail = (error) => {
                if (!active()) return;
                this.#channels.delete(key);
                const listeners = [...channel.observers];
                channel.observers.clear();
                channel.latest = undefined;
                channel.stop?.();
                for (const listener of listeners) listener.onError(error);
            };
            try {
                channel.stop = start(publish, fail);
                if (!active()) channel.stop();
            } catch (error) {
                fail(error);
            }
        }

        return () => {
            if (!channel.observers.delete(observer) || channel.observers.size) return;
            this.#channels.delete(key);
            channel.latest = undefined;
            channel.stop?.();
        };
    }
}

let instance;
export function getPollStreams() {
    return instance ??= new PollStreams();
}
