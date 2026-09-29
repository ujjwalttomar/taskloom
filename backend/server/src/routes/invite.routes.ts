import express from "express";
import { sendInvite, getInviteDetails, acceptInvite } from "../controllers/invite.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { isMember, isAdmin } from "../middlewares/auth.middleware";
import { inviteLimiter } from "../middlewares/rateLimiter";

const router = express.Router();

router.post(
    "/workspaces/:workspaceId/invites",
    authenticate,
    isMember,
    isAdmin,
    inviteLimiter,
    sendInvite
);

router.get("/invites/:token", getInviteDetails);

router.post("/invites/:token/accept", authenticate, acceptInvite);

export default router;
