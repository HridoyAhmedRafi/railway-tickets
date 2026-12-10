import { GoogleGenAI } from "@google/genai";
import { ApiError } from "../../lib/api-error.ts";
import { chatCollection, type IChat } from "./chat.model.ts";
import { matchFaqs } from "./faq.ts";

export interface ChatSummary {
  id: string;
  message: string;
  response: string;
  createdAt: string;
}

const ai = new GoogleGenAI({});
const FALLBACK_MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash"];
const RETRYABLE_STATUSES = new Set([404, 429, 500, 502, 503, 504]);

const SYSTEM_INSTRUCTION = [
  "You are the chat assistant built into the RTBS dashboard for a Bangladesh railway ticket booking system.",
  "You help passengers, train operators, and admins with trains, bookings, payments, and accounts.",
  "You may also answer general questions that are outside the RTBS domain. Answer those briefly and helpfully instead of refusing.",
  "For RTBS questions, never invent policies, fares, schedules, refund rules, or account details. If you are unsure, say so and point the user to the dashboard or support.",
  "RTBS does not offer refunds: cancelling a booking only releases the seats.",
  "Be concise, and mention RTBS or railway help only when it is genuinely relevant to what was asked.",
].join(" ");

const FAQ_RULES = [
  "Some questions match an entry from the internal RTBS FAQ, which is listed below when it matches.",
  "A matched FAQ entry is authoritative: answer from it in your own words, keep every fact it states, and never contradict it or add rules it does not contain.",
  "If the question is only partly covered, answer the covered part from the FAQ and say plainly that you are not certain about the rest.",
  "If no FAQ entry covers the question, do not invent a policy, fare, schedule, or refund rule; say you do not have that detail and point the user to the dashboard or support.",
].join(" ");

const buildSystemInstruction = (message: string): string => {
  const faqs = matchFaqs(message);

  if (faqs.length === 0) {
    return [SYSTEM_INSTRUCTION, FAQ_RULES].join("\n\n");
  }

  const faqBlock = faqs
    .map((faq) => `Q: ${faq.question}\nA: ${faq.answer}`)
    .join("\n\n");

  return [
    SYSTEM_INSTRUCTION,
    FAQ_RULES,
    `Internal RTBS FAQ entries matched for this question:\n\n${faqBlock}`,
  ].join("\n\n");
};

const toSummary = (chat: IChat): ChatSummary => ({
  id: chat._id?.toString() ?? "",
  message: chat.message,
  response: chat.response,
  createdAt: chat.createdAt.toISOString(),
});

const errorStatus = (error: unknown): number | null => {
  if (typeof error !== "object" || error === null) return null;

  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : null;
};

const generateReply = async (message: string): Promise<string> => {
  const configuredModel = process.env.GEMINI_MODEL?.trim();
  const models = [
    ...new Set(
      [configuredModel, ...FALLBACK_MODELS].filter(
        (model): model is string => Boolean(model),
      ),
    ),
  ];

  let lastError: unknown = null;

  for (const model of models) {
    try {
      const result = await ai.models.generateContent({
        model,
        contents: message,
        config: {
          systemInstruction: buildSystemInstruction(message),
          maxOutputTokens: 600,
        },
      });

      const reply = result.text?.trim();

      if (reply) return reply;

      lastError = new Error("The model returned an empty response.");
    } catch (error) {
      lastError = error;

      const status = errorStatus(error);
      if (status === null || !RETRYABLE_STATUSES.has(status)) break;
    }
  }

  console.error("Chat generation failed:", lastError);

  throw new ApiError(
    502,
    "CHAT_UNAVAILABLE",
    "The assistant could not respond right now. Try again.",
  );
};

const createChat = async (message: string): Promise<ChatSummary> => {
  const response = await generateReply(message);

  const doc: IChat = {
    message,
    response,
    createdAt: new Date(),
  };

  const result = await chatCollection.insertOne(doc);

  return toSummary({ ...doc, _id: result.insertedId });
};

export default { createChat };
