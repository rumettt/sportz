import { Router } from "express";
import { desc, eq } from "drizzle-orm";
import { db } from "../db/db.js";
import { commentary } from "../db/schema.js";
import {
  createCommentarySchema,
  listCommentaryQuerySchema,
} from "../validation/commentary.js";
import { matchIdParamSchema } from "../validation/matches.js";

export const commentaryRouter = Router({ mergeParams: true });

const MAX_LIMIT = 100;

commentaryRouter.get("/", async (req, res) => {
  const parsedParams = matchIdParamSchema.safeParse(req.params);

  if (!parsedParams.success) {
    return res.status(400).json({
      error: "Invalid match ID.",
      details: parsedParams.error.issues,
    });
  }

  const parsedQuery = listCommentaryQuerySchema.safeParse(req.query);

  if (!parsedQuery.success) {
    return res.status(400).json({
      error: "Invalid query.",
      details: parsedQuery.error.issues,
    });
  }

  const limit = Math.min(parsedQuery.data.limit ?? 100, MAX_LIMIT);
  const offset = parsedQuery.data.offset ?? 0;

  try {
    const data = await db
      .select()
      .from(commentary)
      .where(eq(commentary.matchId, parsedParams.data.id))
      .orderBy(desc(commentary.createdAt), desc(commentary.id))
      .limit(limit)
      .offset(offset);

    return res.status(200).json({ data });
  } catch (error) {
    console.error("Failed to list commentary", error);
    return res.status(500).json({ error: "Failed to list commentary." });
  }
});

commentaryRouter.post("/", async (req, res) => {
  const parsedParams = matchIdParamSchema.safeParse(req.params);

  if (!parsedParams.success) {
    return res.status(400).json({
      error: "Invalid match ID.",
      details: parsedParams.error.issues,
    });
  }

  const parsedBody = createCommentarySchema.safeParse(req.body);

  if (!parsedBody.success) {
    return res.status(400).json({
      error: "Invalid payload.",
      details: parsedBody.error.issues,
    });
  }

  try {
    const [entry] = await db
      .insert(commentary)
      .values({
        matchId: parsedParams.data.id,
        minute: parsedBody.data.minutes,
        sequence: parsedBody.data.sequence,
        period: parsedBody.data.period,
        eventType: parsedBody.data.eventType,
        actor: parsedBody.data.actor,
        team: parsedBody.data.team,
        message: parsedBody.data.message,
        metadata: parsedBody.data.metadata,
        tags: parsedBody.data.tags,
      })
      .returning();

    if (res.app.locals.broadcastCommentaryCreated) {
      res.app.locals.broadcastCommentaryCreated(entry.matchId, entry);
    }

    return res.status(201).json({ data: entry });
  } catch (error) {
    console.error("Failed to create commentary", error);
    return res.status(500).json({ error: "Failed to create commentary." });
  }
});
