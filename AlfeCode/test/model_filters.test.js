const { isVisibleProviderModel } = require("../executable/model_filters");

describe("isVisibleProviderModel", () => {
    test("hides the retired OpenRouter KAT Coder Pro V2 model", () => {
        expect(isVisibleProviderModel({ id: "kwaipilot/kat-coder-pro-v2" })).toBe(false);
        expect(isVisibleProviderModel({ id: "openrouter/kwaipilot/kat-coder-pro-v2" })).toBe(false);
    });

    test("keeps the replacement KAT Coder Pro V2.5 model visible", () => {
        expect(isVisibleProviderModel({ id: "kwaipilot/kat-coder-pro-v2.5" })).toBe(true);
    });
});
