const HIDDEN_PROVIDER_MODEL_IDS = new Set([
    "kwaipilot/kat-coder-pro-v2",
    "openrouter/kwaipilot/kat-coder-pro-v2",
]);

function isVisibleProviderModel(model) {
    return !HIDDEN_PROVIDER_MODEL_IDS.has(model?.id);
}

module.exports = { isVisibleProviderModel };
