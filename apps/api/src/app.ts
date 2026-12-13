import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import router from "./routes/index.ts";
import { ApiError } from "./lib/api-error.ts";
import { compressResponses } from "./middleware/compress.ts";

const app: Express = express();

app.use(compressResponses);

app.use(express.urlencoded({ extended: true }));

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use("/api/v1", router);

app.get("/", (req: Request, res: Response) => {
  res.send("Hello Railway!");
});

app.use((error: unknown, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.status).send({
      error: { code: error.code, message: error.message },
    });
    return;
  }

  if (
    error instanceof SyntaxError &&
    (error as { status?: unknown }).status === 400
  ) {
    res.status(400).send({
      error: {
        code: "VALIDATION_ERROR",
        message: "Request body must be valid JSON.",
      },
    });
    return;
  }

  console.error(error);
  res.status(500).send({
    error: {
      code: "INTERNAL_ERROR",
      message: "Something went wrong on our side.",
    },
  });
});

export default app;
