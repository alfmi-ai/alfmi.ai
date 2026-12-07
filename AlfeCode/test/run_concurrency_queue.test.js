const {
    RunConcurrencyQueue,
    normalizeConcurrency,
} = require("../executable/run_concurrency_queue");

describe("RunConcurrencyQueue", () => {
    test("defaults invalid concurrency values to one", () => {
        expect(normalizeConcurrency(undefined)).toBe(1);
        expect(normalizeConcurrency("invalid")).toBe(1);
        expect(normalizeConcurrency(0)).toBe(1);
    });

    test("queues tasks in FIFO order until a slot is released", async () => {
        const queue = new RunConcurrencyQueue();
        const first = queue.acquire("session", 1);
        const second = queue.acquire("session", 1);
        expect(first.queued).toBe(false);
        expect(second.queued).toBe(true);

        const firstRelease = await first.promise;
        let secondStarted = false;
        second.promise.then(() => { secondStarted = true; });
        await Promise.resolve();
        expect(secondStarted).toBe(false);

        firstRelease();
        const secondRelease = await second.promise;
        expect(secondStarted).toBe(true);
        secondRelease();
    });

    test("allows the configured number of tasks to run concurrently", async () => {
        const queue = new RunConcurrencyQueue();
        const first = queue.acquire("session", 2);
        const second = queue.acquire("session", 2);
        const third = queue.acquire("session", 2);
        expect(first.queued).toBe(false);
        expect(second.queued).toBe(false);
        expect(third.queued).toBe(true);

        const firstRelease = await first.promise;
        const secondRelease = await second.promise;
        firstRelease();
        const thirdRelease = await third.promise;
        secondRelease();
        thirdRelease();
    });
});
