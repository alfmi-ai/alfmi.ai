const SIZE_TO_ASPECT_RATIO = {
  "1024x1024": "1:1",
  "1024x1792": "9:16",
  "1792x1024": "16:9"
};

export function openRouterImageRequest({ model, prompt, size }) {
  return {
    model,
    messages: [{ role: "user", content: prompt }],
    modalities: ["image", "text"],
    image_config: {
      aspect_ratio: SIZE_TO_ASPECT_RATIO[size] || "1:1"
    }
  };
}

export function extractOpenRouterImage(responseData) {
  const images = responseData?.choices?.[0]?.message?.images;
  if (!Array.isArray(images) || images.length === 0) {
    return { url: null, b64: null };
  }

  const image = images[0];
  const value = image?.image_url?.url || image?.image_url || image?.url || null;
  if (typeof value !== "string") {
    return { url: null, b64: null };
  }

  const dataUrl = value.match(/^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/s);
  if (dataUrl) {
    return { url: null, b64: dataUrl[1] };
  }
  return { url: value, b64: null };
}
