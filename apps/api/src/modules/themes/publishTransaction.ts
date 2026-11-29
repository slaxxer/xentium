import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../infrastructure/db.js";
import { XentiumError } from "../../shared/errors/XentiumError.js";
import { XEC } from "../../shared/errors/xec.js";

/** A concurrent write to a draft we read invalidates the whole publish snapshot. */
export async function runPublishTransaction<T>(write: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await prisma.$transaction(write, { isolationLevel: "RepeatableRead", timeout: 30_000 });
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "P2034")) throw error;
      if (attempt >= 3) throw new XentiumError({
        code: XEC.API_CONFLICT, httpStatus: 409, persist: false,
        message: "The theme changed during publication. Review the draft and publish again.",
      });
    }
  }
}
