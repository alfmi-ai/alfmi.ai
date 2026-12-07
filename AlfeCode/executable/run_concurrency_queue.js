"use strict";

const DEFAULT_CONCURRENCY = 1;
const MAX_CONCURRENCY = 20;

const normalizeConcurrency = (value) => {
    const parsed = Number.parseInt(value, 10);
    if (!Number.isFinite(parsed)) return DEFAULT_CONCURRENCY;
    return Math.min(MAX_CONCURRENCY, Math.max(DEFAULT_CONCURRENCY, parsed));
};

class RunConcurrencyQueue {
    constructor() {
        this.sessions = new Map();
    }

    acquire(sessionId, requestedLimit) {
        const key = String(sessionId || "anonymous");
        const limit = normalizeConcurrency(requestedLimit);
        let state = this.sessions.get(key);
        if (!state) {
            state = { active: 0, limit, pending: [] };
            this.sessions.set(key, state);
        }
        state.limit = limit;

        const queued = state.active >= state.limit || state.pending.length > 0;
        let item;
        const promise = new Promise((resolve) => {
            item = { resolve, cancelled: false };
            state.pending.push(item);
            this.#drain(key, state);
        });

        return {
            queued,
            promise,
            cancel: () => {
                if (!item || item.cancelled || item.release) return false;
                item.cancelled = true;
                state.pending = state.pending.filter((candidate) => candidate !== item);
                this.#cleanup(key, state);
                return true;
            },
        };
    }

    #drain(key, state) {
        while (state.active < state.limit && state.pending.length) {
            const item = state.pending.shift();
            if (item.cancelled) continue;
            state.active += 1;
            let released = false;
            item.release = () => {
                if (released) return;
                released = true;
                state.active = Math.max(0, state.active - 1);
                this.#drain(key, state);
                this.#cleanup(key, state);
            };
            item.resolve(item.release);
        }
        this.#cleanup(key, state);
    }

    #cleanup(key, state) {
        if (state.active === 0 && state.pending.length === 0) {
            this.sessions.delete(key);
        }
    }
}

module.exports = { RunConcurrencyQueue, normalizeConcurrency, DEFAULT_CONCURRENCY, MAX_CONCURRENCY };
