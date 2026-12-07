const OpenAI = require("openai");

const client = new OpenAI({
  apiKey: process.env.KAT_API_KEY || "sk-kat-YOURKEYHERE",
  baseURL: "https://litellm.alfe.sh/v1",
});

async function main() {
  console.log("--- Non-streaming test ---");
  const res = await client.chat.completions.create({
    model: "kwaipilot/kat-coder-pro-v2.5",
    messages: [
      { role: "system", content: "You are a senior developer." },
      {
        role: "user",
        content:
          "Write a bash one-liner that finds the 5 largest files under /var recursively.",
      },
    ],
    max_tokens: 512,
    temperature: 0.2,
  });

  console.log(res.choices[0].message.content);
  const usage = res.usage;
  console.log(
    `\n[tokens] prompt=${usage.prompt_tokens} completion=${usage.completion_tokens}`
  );

  console.log("\n--- Streaming test ---");
  const stream = await client.chat.completions.create({
    model: "kwaipilot/kat-coder-pro-v2.5",
    messages: [{ role: "user", content: "Explain MoE models in 2 sentences." }],
    stream: true,
    max_tokens: 256,
  });

  let chars = 0;
  let reasoningChars = 0;
  const t0 = Date.now();

  for await (const chunk of stream) {
    const d = chunk.choices[0]?.delta || {};
    // Debug: uncomment to inspect raw chunks.
    console.log(JSON.stringify(chunk).slice(0, 200));

    if (d.reasoning_content) {
      reasoningChars += d.reasoning_content.length;
    }
    const delta = d.content || "";
    process.stdout.write(delta);
    chars += delta.length;
  }

  const secs = (Date.now() - t0) / 1000;
  console.log(
    `\n[streamed ${chars} chars in ${secs.toFixed(1)}s]${
      reasoningChars ? ` (+${reasoningChars} chars of reasoning)` : ""
    }`
  );
}

main().catch((err) => {
  console.error("FAILED:", err.status ?? "", err.message);
  process.exit(1);
});
