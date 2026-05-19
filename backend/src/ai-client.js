import config from "./config.js";
import logger from "./logger.js";

async function callN8nWebhook({ webhookUrl, payload }) {
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`n8n webhook failed (${response.status}): ${text.slice(0, 200)}`);
  }

  const data = await response.json();
  return data.reply || data.output || data.message || "";
}

async function safeJson(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

async function callOllama({
  ollamaUrl,
  model,
  systemPrompt,
  history,
  message,
}) {
  const messages = [
    { role: "system", content: systemPrompt },
    ...history.map((item) => ({ role: item.role, content: item.content })),
    { role: "user", content: message },
  ];

  const response = await fetch(ollamaUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages,
      stream: false,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Ollama call failed (${response.status}): ${text.slice(0, 200)}`);
  }

  const data = await response.json();
  return data?.message?.content || "";
}

async function callGroq({
  apiKey,
  baseUrl,
  model,
  systemPrompt,
  history,
  message,
}) {
  const messages = [
    { role: "system", content: systemPrompt },
    ...history.map((item) => ({ role: item.role, content: item.content })),
    { role: "user", content: message },
  ];

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.3,
      stream: false,
    }),
  });

  if (!response.ok) {
    const err = await safeJson(response);
    throw new Error(
      `Groq call failed (${response.status}): ${err?.error?.message || "unknown"}`,
    );
  }

  const data = await response.json();
  return data?.choices?.[0]?.message?.content || "";
}

export async function generateReply(options) {
  const {
    message,
    history,
    userId,
    chatId,
    modelConfig,
  } = options;

  const {
    n8nWebhookUrl,
    ollamaUrl,
    ollamaModel,
    groqApiKey,
    groqBaseUrl,
    systemPrompt,
  } = config.ai;

  const payload = {
    message,
    history,
    systemPrompt,
    userId,
    chatId,
  };

  const hasExplicitProviderSelection = Boolean(modelConfig?.provider);

  // 1. Try n8n if no explicit provider selected
  if (n8nWebhookUrl && !hasExplicitProviderSelection) {
    try {
      logger.debug("Attempting n8n webhook...");
      const n8nReply = await callN8nWebhook({ webhookUrl: n8nWebhookUrl, payload });
      if (n8nReply) return n8nReply;
    } catch (error) {
      logger.error("n8n webhook error:", error.message);
    }
  }

  // 2. Try Groq if selected
  if (modelConfig?.provider === "groq" && groqApiKey) {
    try {
      logger.debug("Attempting Groq API...");
      return await callGroq({
        apiKey: groqApiKey,
        baseUrl: groqBaseUrl,
        model: modelConfig.model,
        systemPrompt,
        history,
        message,
      });
    } catch (error) {
      logger.error("Groq error:", error.message);
    }
  }

  // 3. Try Ollama (explicit or fallback)
  if (ollamaUrl) {
    const targetModel = modelConfig?.provider === "ollama" ? modelConfig.model : ollamaModel;
    try {
      logger.debug(`Attempting Ollama (${targetModel})...`);
      return await callOllama({
        ollamaUrl,
        model: targetModel,
        systemPrompt,
        history,
        message,
      });
    } catch (error) {
      logger.error("Ollama error:", error.message);
      if (modelConfig?.provider === "ollama") throw error; // If explicitly asked for Ollama and it fails, throw
    }
  }

  throw new Error(
    "AI response failed: All configured providers failed or no provider available.",
  );
}
