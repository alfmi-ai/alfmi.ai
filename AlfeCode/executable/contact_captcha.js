const crypto = require("crypto");

const secret = process.env.CONTACT_CAPTCHA_SECRET || crypto.randomBytes(32).toString("hex");
const usedChallenges = new Map();
const lifetimeMs = 10 * 60 * 1000;

function cleanup(now) {
    for (const [nonce, expiresAt] of usedChallenges) {
        if (expiresAt <= now) usedChallenges.delete(nonce);
    }
}

function sign(encodedPayload) {
    return crypto.createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

function createChallenge() {
    const left = crypto.randomInt(2, 10);
    const right = crypto.randomInt(2, 10);
    const payload = Buffer.from(JSON.stringify({
        left,
        right,
        expiresAt: Date.now() + lifetimeMs,
        nonce: crypto.randomBytes(16).toString("hex"),
    })).toString("base64url");
    return { question: `What is ${left} + ${right}?`, token: `${payload}.${sign(payload)}` };
}

function verifyChallenge(token, answer) {
    const now = Date.now();
    cleanup(now);
    if (typeof token !== "string" || !/^\d+$/.test(String(answer || "").trim())) return false;
    const [payload, signature, extra] = token.split(".");
    if (!payload || !signature || extra) return false;
    const expected = Buffer.from(sign(payload));
    const received = Buffer.from(signature);
    if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) return false;
    try {
        const challenge = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
        if (!challenge.nonce || challenge.expiresAt < now || usedChallenges.has(challenge.nonce)) return false;
        if (Number(answer) !== challenge.left + challenge.right) return false;
        usedChallenges.set(challenge.nonce, challenge.expiresAt);
        return true;
    } catch {
        return false;
    }
}

module.exports = { createChallenge, verifyChallenge };
