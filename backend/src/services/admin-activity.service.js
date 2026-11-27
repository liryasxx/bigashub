import { AppError } from "../middleware/errors.js";
import { recordAdminActivity } from "../utils/admin-activity.js";

export class AdminActivityService {
  constructor(repo) {
    this.repo = repo;
  }

  list(actorId, query) {
    return this.repo.transaction(async (tx) => {
      if (
        (await this.repo.admin(actorId, tx))?.role !== "admin"
      ) {
        throw new AppError(
          403,
          "FORBIDDEN",
          "Administrator access is required.",
        );
      }

      return this.repo.list(query, tx);
    });
  }

  signIn(actorId) {
    return this.repo.transaction(async (tx) => {
      const actor = await this.repo.admin(actorId, tx);

      await recordAdminActivity(tx, actorId, {
        action: "auth.login",
        subjectId: actorId,
        subjectLabel:
          actor?.display_name || "Administrator",
        reason: "Signed in successfully.",
      });
    });
  }
}