const {
    getModelOnlyProvider,
    getModelOnlyProviderModel,
    resolveCurrentCodexModel,
} = require('../server_defs');

describe('getModelOnlyProvider', () => {
    test('routes KAT Coder Pro V2.5 through LiteLLM', () => {
        expect(getModelOnlyProvider('kwaipilot/kat-coder-pro-v2.5')).toBe('litellm');
    });

    test('keeps OpenRouter-prefixed models on OpenRouter', () => {
        expect(getModelOnlyProvider('openrouter/openai/gpt-5-mini')).toBe('openrouter');
    });

    test('uses the provider-facing LiteLLM model name', () => {
        expect(getModelOnlyProviderModel('kwaipilot/kat-coder-pro-v2.5')).toBe('kwaipilot/kat-coder-pro-v2.5');
    });

    test('strips the routing prefix from OpenRouter model names', () => {
        expect(getModelOnlyProviderModel('openrouter/openai/gpt-5-mini')).toBe('openai/gpt-5-mini');
    });
});

describe('retired model migration', () => {
    test('replaces KAT Coder Pro V2 with V2.5', () => {
        expect(resolveCurrentCodexModel('kwaipilot/kat-coder-pro-v2'))
            .toBe('kwaipilot/kat-coder-pro-v2.5');
        expect(resolveCurrentCodexModel('openrouter/kwaipilot/kat-coder-pro-v2'))
            .toBe('kwaipilot/kat-coder-pro-v2.5');
    });

    test('leaves current models unchanged', () => {
        expect(resolveCurrentCodexModel('kwaipilot/kat-coder-pro-v2.5'))
            .toBe('kwaipilot/kat-coder-pro-v2.5');
    });
});
