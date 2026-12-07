export function truncateConversation(conversation, maxTokens, countMessageTokens) {
  if (conversation.length === 0) {
    return [];
  }

  const [systemMessage, ...messages] = conversation;
  let includedTokens = 0;
  let firstIncludedIndex = messages.length;

  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const messageTokens = countMessageTokens(messages[index]);
    if (includedTokens + messageTokens > maxTokens) {
      break;
    }
    includedTokens += messageTokens;
    firstIncludedIndex = index;
  }

  return [systemMessage, ...messages.slice(firstIncludedIndex)];
}
