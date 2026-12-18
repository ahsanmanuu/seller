export class ConflictError extends Error {
  public readonly code: string;
  public readonly serverVersion: number;
  public readonly clientVersion: number;

  constructor(message: string, serverVersion: number, clientVersion: number) {
    super(message);
    this.name = 'ConflictError';
    this.code = 'VERSION_CONFLICT';
    this.serverVersion = serverVersion;
    this.clientVersion = clientVersion;

    // Maintains proper stack trace in V8 environments
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, ConflictError);
    }
  }

  toJSON() {
    return {
      code: this.code,
      message: this.message,
      details: {
        serverVersion: this.serverVersion,
        clientVersion: this.clientVersion,
      },
    };
  }

  static isConflictError(error: unknown): error is ConflictError {
    return error instanceof ConflictError;
  }
}