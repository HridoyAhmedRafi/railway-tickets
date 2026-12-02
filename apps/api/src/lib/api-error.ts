/**
 * Errors raised by API modules. The Express error handler turns these into the
 * documented `{ error: { code, message } }` response shape.
 */
export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }

  static validation(message: string): ApiError {
    return new ApiError(400, "VALIDATION_ERROR", message);
  }

  static notFound(message: string): ApiError {
    return new ApiError(404, "NOT_FOUND", message);
  }

  static conflict(message: string): ApiError {
    return new ApiError(409, "CONFLICT", message);
  }
}
