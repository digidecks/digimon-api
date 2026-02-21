import jwt from "jsonwebtoken";
import { JWTPayload } from "../types/types";

// PreHandler for verifying access token
export const verifyAccessToken = async (req: any, reply: any) => {
    const token = req.cookies.access_token;
    if (!token) return reply.status(401).send({ error: "Missing access token" });

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET!) as JWTPayload;
        if (payload.type !== "access") {
            return reply.status(401).send({ error: "Invalid token type" });
        }
        (req as any).user = payload;
    } catch (err) {
        return reply.status(401).send({ error: "Invalid or expired access token" });
    }
};

export const verifyRefreshToken = async (req: any, reply: any) => {
    const token = req.cookies.refresh_token;
    if (!token) return reply.status(401).send({ error: "Missing refresh token" });

    try {
        const payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET!) as JWTPayload;
        if (payload.type !== "refresh") {
            return reply.status(401).send({ error: "Invalid token type" });
        }
    } catch (err) {
        return reply.status(401).send({ error: "Invalid or expired refresh token" });
    }
};