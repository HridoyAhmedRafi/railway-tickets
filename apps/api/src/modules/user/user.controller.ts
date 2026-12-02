import type { Request, Response } from "express";
import { ApiError } from "../../lib/api-error.ts";
import userService from "./user.service.ts";

const getAllUsers = async (req: Request, res: Response) => {
  const role = typeof req.query.role === "string" ? req.query.role : undefined;
  const users = await userService.loadAllUsers({ role });
  res.send({ data: users });
};

const updateUserRole = async (req: Request, res: Response) => {
  const { userId } = req.params;
  const id = typeof userId === "string" ? userId : userId?.[0];

  if (!id) {
    throw ApiError.validation("userId is required.");
  }

  const body = req.body as { role?: unknown };
  const role = typeof body.role === "string" ? body.role : "";

  const result = await userService.updateUserRole(id, role);
  res.send({ data: result });
};

export default {
  getAllUsers,
  updateUserRole,
};
