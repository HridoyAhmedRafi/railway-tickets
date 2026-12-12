import { Router } from "express";
import chatController from "./chat.controller.ts";
import { requireActor } from "../../middleware/auth.ts";

export const chatRouter = Router();

chatRouter.post("/", requireActor, chatController.createChat);
