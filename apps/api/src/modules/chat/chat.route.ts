import { Router } from "express";
import { GoogleGenAI } from "@google/genai";
import chatController from "./chat.controller.ts";

export const chatRouter = Router();

const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY as string });

chatRouter.post("/", chatController.createChat);

chatRouter.get("/general", async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  const interaction = await ai.interactions.create({
    model: process.env.GEMINI_MODEL as string,
    input: "What is meaning of name of Hridoy?",
    stream: true,
  });

  for await (const event of interaction) {
    console.log(event);
  }

  res.send(interaction.output_text);
});
