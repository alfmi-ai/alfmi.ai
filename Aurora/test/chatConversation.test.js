import assert from "node:assert/strict";
import test from "node:test";

import { truncateConversation } from "../src/chatConversation.js";

const tokenCount = message => message.content.length;

test("truncateConversation keeps the system message first", () => {
  const conversation = [
    { role: "system", content: "instructions" },
    { role: "user", content: "old question" },
    { role: "assistant", content: "old answer" },
    { role: "user", content: "new" }
  ];

  const result = truncateConversation(conversation, 13, tokenCount);

  assert.deepEqual(result, [
    conversation[0],
    conversation[2],
    conversation[3]
  ]);
  assert.equal(result[0].role, "system");
});

test("truncateConversation preserves chronological order without truncation", () => {
  const conversation = [
    { role: "system", content: "instructions" },
    { role: "user", content: "question" },
    { role: "assistant", content: "answer" }
  ];

  assert.deepEqual(truncateConversation(conversation, 100, tokenCount), conversation);
});

test("truncateConversation handles an empty conversation", () => {
  assert.deepEqual(truncateConversation([], 100, tokenCount), []);
});
