import { Router } from "express";
import chatController from "./chat.controller.ts";

export const chatRouter = Router();

chatRouter.post("/", chatController.createChat);
