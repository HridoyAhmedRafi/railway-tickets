import { Router } from "express";
import userController from "./user.controller.ts";
import { requireActor, requireRole } from "../../middleware/auth.ts";

const userRouter = Router();

userRouter.use(requireActor);
userRouter.use(requireRole("admin"));

userRouter.get("/", userController.getAllUsers);
userRouter.patch("/:userId/role", userController.updateUserRole);

export default userRouter;
