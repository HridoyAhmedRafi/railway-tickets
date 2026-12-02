import { Router } from "express";
import userController from "./user.controller.ts";

const userRouter = Router();

userRouter.get("/", userController.getAllUsers);
userRouter.patch("/:userId/role", userController.updateUserRole);

export default userRouter;
