const presets = {
  general: {
    system: "You are Gemma 4 running locally inside a browser demo. Be concise, useful, and structured.",
    prompt: "Give me a quick overview of what Gemma 4 can do locally on a Mac through Ollama."
  },
  reasoning: {
    system: "You are a strong reasoning assistant. Show clear steps only when they help the user.",
    prompt: "A team has 8 tasks, 3 engineers, and 2 deadlines. Give me a sensible prioritization strategy and explain the tradeoffs."
  },
  coding: {
    system: "You are a practical coding assistant. Prefer clean JavaScript examples and brief explanation.",
    prompt: "Write a JavaScript function that retries a fetch request up to 3 times with exponential backoff."
  },
  multilingual: {
    system: "You are a multilingual assistant. Preserve meaning and keep the response natural.",
    prompt: "Translate this into Hindi and Arabic: The local Gemma 4 demo is working correctly."
  },
  vision: {
    system: "You are a vision assistant. Describe exactly what is visible, then answer the user request.",
    prompt: "Analyze the uploaded image. Describe the main subject, style, colors, and what the image is likely used for."
  }
};

const elements = {
  serverStatus: document.getElementById("serverStatus"),
  modelStatus: document.getElementById("modelStatus"),
  activeModel: document.getElementById("activeModel"),
  statusNote: document.getElementById("statusNote"),
  modelSelect: document.getElementById("modelSelect"),
  presetSelect: document.getElementById("presetSelect"),
  systemPrompt: document.getElementById("systemPrompt"),
  userPrompt: document.getElementById("userPrompt"),
  imageInput: document.getElementById("imageInput"),
  imagePreview: document.getElementById("imagePreview"),
  imageEmpty: document.getElementById("imageEmpty"),
  runButton: document.getElementById("runButton"),
  clearButton: document.getElementById("clearButton"),
  responseState: document.getElementById("responseState"),
  responseBox: document.getElementById("responseBox"),
  latencyMetric: document.getElementById("latencyMetric"),
  tokenMetric: document.getElementById("tokenMetric"),
  temperatureInput: document.getElementById("temperatureInput"),
  temperatureValue: document.getElementById("temperatureValue")
};

let uploadedImageBase64 = null;
let uploadedImageUrl = null;

function setPreset(name) {
  const preset = presets[name];
  if (!preset) return;
  elements.systemPrompt.value = preset.system;
  elements.userPrompt.value = preset.prompt;
}

function setLoading(isLoading) {
  elements.runButton.disabled = isLoading;
  elements.runButton.textContent = isLoading ? "Running..." : "Run Prompt";
}

function showResponse(text) {
  elements.responseState.hidden = true;
  elements.responseBox.hidden = false;
  elements.responseBox.textContent = text;
}

function showState(text) {
  elements.responseBox.hidden = true;
  elements.responseState.hidden = false;
  elements.responseState.textContent = text;
}

function clearImage() {
  uploadedImageBase64 = null;
  if (uploadedImageUrl) {
    URL.revokeObjectURL(uploadedImageUrl);
    uploadedImageUrl = null;
  }
  elements.imagePreview.hidden = true;
  elements.imageEmpty.hidden = false;
  elements.imageInput.value = "";
}

async function readFileAsBase64(file) {
  const arrayBuffer = await file.arrayBuffer();
  let binary = "";
  const bytes = new Uint8Array(arrayBuffer);
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function refreshStatus() {
  try {
    const response = await fetch("/api/status");
    const data = await response.json();
    if (!response.ok || !data.ok) {
      throw new Error(data.error || "Unable to reach local Ollama runtime");
    }

    const installedModels = data.models.filter((model) => model.name.startsWith("gemma4"));
    elements.serverStatus.textContent = "Running";
    elements.modelStatus.textContent = installedModels.length ? `${installedModels.length} installed` : "None installed";
    elements.activeModel.textContent = installedModels[0]?.name || "No Gemma 4 model detected";
    elements.statusNote.textContent = installedModels.length
      ? "Local Ollama is reachable and Gemma 4 is available for the browser demo."
      : "Local Ollama is running, but no Gemma 4 Ollama model is installed yet.";

    elements.modelSelect.innerHTML = "";
    installedModels.forEach((model) => {
      const option = document.createElement("option");
      option.value = model.name;
      option.textContent = `${model.name} (${Math.round((model.size || 0) / 1024 / 1024 / 1024 * 10) / 10} GB)`;
      elements.modelSelect.appendChild(option);
    });

    if (!installedModels.length) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "No Gemma 4 model installed";
      elements.modelSelect.appendChild(option);
    }
  } catch (error) {
    elements.serverStatus.textContent = "Offline";
    elements.modelStatus.textContent = "Unavailable";
    elements.activeModel.textContent = "-";
    elements.statusNote.textContent = error.message;
    elements.modelSelect.innerHTML = '<option value="">Server unavailable</option>';
  }
}

async function runPrompt() {
  const model = elements.modelSelect.value;
  if (!model) {
    showState("No Gemma 4 model is available yet.");
    return;
  }

  const prompt = elements.userPrompt.value.trim();
  if (!prompt) {
    showState("Enter a prompt first.");
    return;
  }

  setLoading(true);
  showState("Running local Gemma 4 inference...");
  elements.latencyMetric.textContent = "-";
  elements.tokenMetric.textContent = "-";

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        system: elements.systemPrompt.value.trim(),
        prompt,
        images: uploadedImageBase64 ? [uploadedImageBase64] : [],
        temperature: Number(elements.temperatureInput.value)
      })
    });

    const data = await response.json();
    if (!response.ok || !data.ok) {
      throw new Error(data.error || "Local chat request failed");
    }

    showResponse(data.response || "(No text returned)");
    elements.latencyMetric.textContent = `${data.seconds.toFixed(2)}s`;
    elements.tokenMetric.textContent = data.evalCount ? `${data.evalCount} tokens` : "Tokens n/a";
  } catch (error) {
    showState(error.message);
  } finally {
    setLoading(false);
  }
}

elements.presetSelect.addEventListener("change", (event) => {
  setPreset(event.target.value);
});

elements.temperatureInput.addEventListener("input", () => {
  elements.temperatureValue.textContent = elements.temperatureInput.value;
});

elements.imageInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) {
    clearImage();
    return;
  }

  uploadedImageBase64 = await readFileAsBase64(file);
  if (uploadedImageUrl) {
    URL.revokeObjectURL(uploadedImageUrl);
  }
  uploadedImageUrl = URL.createObjectURL(file);
  elements.imagePreview.src = uploadedImageUrl;
  elements.imagePreview.hidden = false;
  elements.imageEmpty.hidden = true;
});

elements.runButton.addEventListener("click", runPrompt);

elements.clearButton.addEventListener("click", () => {
  elements.userPrompt.value = "";
  elements.responseBox.textContent = "";
  clearImage();
  showState("Waiting for a prompt.");
});

document.querySelectorAll(".preset-buttons button").forEach((button) => {
  button.addEventListener("click", () => {
    elements.userPrompt.value = button.dataset.prompt || "";
  });
});

setPreset("general");
refreshStatus();
