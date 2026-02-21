import { FastifyPluginAsync } from "fastify";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from 'uuid';
import { supabaseClient } from "../lib/supabaseClient";
import { db } from "../db/db";
import { users } from "../db/schema/users";
import { sessions } from "../db/schema/auth";
import { eq, and } from "drizzle-orm";
import { createUserWithTag, getUser } from "../logic/users.logic";
import { JWTPayload } from "../types/types";
import { ChangePasswordBody, changePasswordSchema, ConfirmUserBody, confirmUserSchema, ResendConfirmationBody, resendConfirmationSchema, ResetPasswordBody, resetPasswordSchema, SignInBody, signInSchema, SignOutBody, signOutSchema, SignUpUserBody, signUpUserSchema } from "../schema/auth.schema";
import { verifyAccessToken, verifyRefreshToken } from "../lib/auth";
import { adminClient } from "../lib/adminClient";

const ACCESS_TOKEN_EXP = 60 * 60; // 1 hour in seconds
const NORMAL_REFRESH_TOKEN_EXP = 60 * 60 * 24; // 1 day in seconds
const PERSIST_REFRESH_TOKEN_EXP = 60 * 60 * 24 * 7; // 7 days in seconds

const authRoute: FastifyPluginAsync = async (app) => {
    app.get("/health", async () => {
        return { status: "ok" };
    });

    app.get("/session", { preHandler: verifyAccessToken }, async (req, reply) => {
        const token = req.cookies.access_token;
        if (!token) return reply.status(401).send({ error: "Missing token" });

        try {
            const payload = jwt.decode(token) as JWTPayload;

            const [storedToken] = await db
                .select()
                .from(sessions)
                .where(and(eq(sessions.userId, payload.sub), eq(sessions.jti, payload.jti), eq(sessions.type, 'access')));

            if (!storedToken || storedToken.revoked) {
                return reply.status(401).send({ error: "Token revoked" });
            }

            // Add check here to see if token is expired based on expiresAt field

            const user = await getUser(db, {
                supabaseSub: payload.sub
            });
            if (!user) return reply.status(404).send({ error: "User not found" });
            return reply.send(user);
        } catch (err) {
            return reply.status(401).send({ error: "Invalid token" });
        }
    });

    app.post("/sign-up", {
        schema: {
            body: signUpUserSchema
        }
    }, async (req, reply) => {
        const { email, password, displayName, role } = req.body as SignUpUserBody

        const options = {
            data: {
                displayName: displayName || email,
                role: role
            },
            emailRedirectTo: `${process.env.PROTOCOL}://${process.env.DOMAIN}/confirmation`
        }

        try {
            const { data, error } = await supabaseClient.auth.signUp({ email, password, options });
            if (error) {
                console.error('Supabase sign-up error:', error);
                return reply.status(error.status || 400).send({
                    code: error.code || "sign-up-failed",
                    message: error.message
                });
            }

            return reply.send({
                user: data.user
            })
        } catch (error: any) {
            console.error('Error during sign up:', error);
            return reply.status(500).send({
                code: "server-error",
                message: error.message || "Unexpected error"
            });
        }
    });

    app.post("/confirm", {
        preHandler: verifyAccessToken,
        schema: {
            body: confirmUserSchema
        }
    }, async (req, reply) => {
        // FIXME::Check if this endpoint should check tokens
        const token = req.cookies.access_token;
        if (!token) return reply.status(401).send({ error: "Missing token" });

        const { id, email, displayName, role } = req.body as ConfirmUserBody

        try {
            const payload = jwt.decode(token) as JWTPayload;

            try {
                await createUserWithTag(db, {
                    supabaseSub: id,
                    email,
                    displayName: displayName,
                    role
                });
            } catch (err) {
                console.error(`Error creating user ${id}:`, err);
                return reply.status(500).send({ error: `Error creating user ${id}` });
            }

            const [user] = await db.select().from(users).where(eq(users.supabaseSub, payload.sub));
            if (!user) return reply.status(404).send({ error: "User not found" });
            return reply.send(user);
        } catch (err) {
            return reply.status(401).send({ error: "Invalid token" });
        }
    });

    app.post("/resend", {
        schema: {
            body: resendConfirmationSchema
        }
    }, async (req, reply) => {
        const { email } = req.body as ResendConfirmationBody

        try {
            const { error } = await supabaseClient.auth.resend({
                type: "signup",
                email,
                options: {
                    emailRedirectTo: `${process.env.PROTOCOL}://${process.env.DOMAIN}/confirmation`, // build dynamically
                },
            });

            if (error) {
                console.error("Error resending confirmation email:", error);
                return reply.status(error.status || 400).send({
                    code: error.code || "resend-failed",
                    message: error.message,
                });
            }

            return reply.send({ message: "Confirmation email resent successfully" });
        } catch (err) {
            console.error("Unexpected error:", err);
            return reply.status(500).send({ error: "Internal server error" });
        }
    });

    app.post("/sign-in", {
        schema: {
            body: signInSchema
        }
    }, async (req, reply) => {
        const { credentials, persist } = req.body as SignInBody;

        const { email } = credentials;

        try {
            const { data, error } = await supabaseClient.auth.signInWithPassword(credentials);

            if (error || !data.session?.access_token) {
                console.error('Supabase sign-in error:', error);
                return reply.status(error?.status || 401).send({
                    code: error?.code || "invalid-credentials",
                    message: error?.message || "Invalid email or password"
                });
            }

            const supabaseUser = data.user;
            const supabaseSub = supabaseUser.id;

            let [user] = await db.select().from(users).where(eq(users.email, email));

            if (!user) {
                user = await createUserWithTag(db, {
                    supabaseSub,
                    email,
                    displayName: supabaseUser.user_metadata.displayName,
                    role: supabaseUser.user_metadata.role
                });
            }

            const jtiAccess = uuidv4();
            const jtiRefresh = uuidv4();

            // Determine refresh token lifetime
            const refreshExp = persist ? PERSIST_REFRESH_TOKEN_EXP : NORMAL_REFRESH_TOKEN_EXP;

            const accessToken = jwt.sign(
                { sub: supabaseSub, jti: jtiAccess, type: 'access', userId: user.supabaseSub, roles: ["user"] },
                process.env.JWT_SECRET!,
                { expiresIn: ACCESS_TOKEN_EXP }
            );

            const refreshToken = jwt.sign(
                { sub: supabaseSub, jti: jtiRefresh, type: 'refresh', userId: user.supabaseSub },
                process.env.JWT_REFRESH_SECRET!,
                { expiresIn: refreshExp }
            );

            // Store access token in DB
            await db.insert(sessions).values({
                userId: supabaseSub,
                jti: jtiAccess,
                type: 'access',
                token: accessToken,
                issuedAt: new Date(),
                expiresAt: new Date(Date.now() + ACCESS_TOKEN_EXP * 1000),
                revoked: false,
            });

            // Store refresh token in DB
            await db.insert(sessions).values({
                userId: supabaseSub,
                jti: jtiRefresh,
                type: 'refresh',
                token: refreshToken,
                issuedAt: new Date(),
                expiresAt: new Date(Date.now() + refreshExp * 1000),
                revoked: false,
            });

            // Set cookies
            reply.setCookie("access_token", accessToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax",
                path: "/",
                maxAge: ACCESS_TOKEN_EXP,
            });

            reply.setCookie("refresh_token", refreshToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax",
                path: "/",
                maxAge: refreshExp,
            });

            return reply.send(user);
        } catch (error: any) {
            console.error('Unexpected error during sign-in:', error);
            return reply.status(500).send({
                code: "server-error",
                message: error.message || "Unexpected error"
            });
        }
    });

    // Refresh token route
    app.post("/refresh", {
        preHandler: verifyRefreshToken,
    }, async (req, reply) => {
        const token = req.cookies.refresh_token;
        if (!token) return reply.status(401).send({ error: "Missing refresh token" });

        try {
            const payload = jwt.decode(token) as JWTPayload;

            // Check DB for valid refresh token
            const [storedToken] = await db
                .select()
                .from(sessions)
                .where(and(eq(sessions.userId, payload.sub), eq(sessions.jti, payload.jti), eq(sessions.type, 'refresh')));
            if (!storedToken || storedToken.revoked) {
                return reply.status(401).send({ error: "Refresh token revoked" });
            }

            // Issue new access token
            const newJti = uuidv4();

            // Issue new access token
            const accessToken = jwt.sign(
                { sub: payload.sub, jti: newJti, userId: payload.userId, type: 'access', roles: payload.roles || ["user"] },
                process.env.JWT_SECRET!,
                { expiresIn: ACCESS_TOKEN_EXP }
            );

            // Insert new access session in DB
            try {
                await db.insert(sessions).values({
                    userId: payload.sub,
                    jti: newJti,
                    type: 'access',
                    token: accessToken,
                    issuedAt: new Date(),
                    expiresAt: new Date(Date.now() + ACCESS_TOKEN_EXP * 1000),
                    revoked: false,
                });
            } catch (err) {
                try {
                    req.log?.error && req.log.error(`Error inserting new access session: ${String(err)}`);
                } catch (e) { /* ignore logging failures */ }
            }

            reply.setCookie("access_token", accessToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax",
                path: "/",
                maxAge: ACCESS_TOKEN_EXP,
            });

            return reply.send({ message: "Access token refreshed" });
        } catch (err) {
            return reply.status(401).send({ error: "Invalid refresh token" });
        }
    });

    app.post("/sign-out", {
        schema: {
            body: signOutSchema
        }
    }, async (req, reply) => {
        // sign-out body may include specific jtis for tokens to remove
        const body = req.body as any as SignOutBody & { accessJti?: string; refreshJti?: string };

        const jtIsToDelete: string[] = [];

        // prefer explicit jtIs in body
        if (body?.accessJti) jtIsToDelete.push(body.accessJti);
        if (body?.refreshJti) jtIsToDelete.push(body.refreshJti);

        // fallback: decode cookies to get jtIs
        try {
            const accessCookie = req.cookies.access_token;
            if (accessCookie) {
                try {
                    const ap = jwt.decode(accessCookie) as JWTPayload | null;
                    if (ap?.jti) jtIsToDelete.push(ap.jti);
                } catch (e) { /* ignore */ }
            }
            const refreshCookie = req.cookies.refresh_token;
            if (refreshCookie) {
                try {
                    const rp = jwt.decode(refreshCookie) as JWTPayload | null;
                    if (rp?.jti) jtIsToDelete.push(rp.jti);
                } catch (e) { /* ignore */ }
            }
        } catch (e) { /* ignore */ }

        // Remove only the specified sessions (by jti). If none found, do nothing.
        for (const jti of jtIsToDelete) {
            try {
                await db.delete(sessions).where(eq(sessions.jti, jti));
            } catch (e) {
                try { req.log?.error && req.log.error(`Error deleting session jti=${jti}: ${String(e)}`); } catch (_) { }
            }
        }

        // Clear cookies using the same attributes as when they were set
        const cookieOptions = {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax" as const,
            path: "/",
        };

        reply.clearCookie("access_token", cookieOptions);
        reply.clearCookie("refresh_token", cookieOptions);

        return reply.send({ message: "Signed out successfully" });
    });

    /**
     * Request password reset
     */

    app.post("/forgot-password", {
        schema: {
            body: resetPasswordSchema
        }
    }, async (req, reply) => {
        const { email } = req.body as ResetPasswordBody;

        if (!email) {
            return reply.status(400).send({ error: "Email is required" });
        }

        try {
            const { data, error } = await supabaseClient.auth.resetPasswordForEmail(email, {
                redirectTo: `${process.env.PROTOCOL}://${process.env.DOMAIN}/reset-password`
            });

            console.log(data)

            if (error) {
                console.error("Error sending password reset email:", error);
                return reply.status(error.status || 400).send({
                    code: error.code || "reset-password-failed",
                    message: error.message,
                });
            }

            return reply.send({ message: "Password reset email sent successfully" });
        } catch (err) {
            console.error("Unexpected error:", err);
            return reply.status(500).send({ error: "Internal server error" });
        }
    });

    /**
     * Reset password
     */
    app.post("/reset-password", {
        schema: {
            body: changePasswordSchema
        }
    }, async (req, reply) => {
        const { accessToken, newPassword } = req.body as ChangePasswordBody;

        if (!accessToken || !newPassword) {
            return reply.status(400).send({ error: "Access token and new password are required" });
        }

        try {
            // Verify the recovery token using admin client
            const { data: userData, error: getUserError } = await adminClient.auth.getUser(accessToken);

            if (getUserError || !userData.user) {
                return reply.status(400).send({ error: "Invalid or expired reset token" });
            }

            const userId = userData.user.id;

            // Use Supabase Admin API to update password
            const { data, error } = await adminClient.auth.admin.updateUserById(
                userId,
                {
                    password: newPassword,
                }
            );

            if (error) {
                console.error("Error resetting password:", error);
                return reply.status(error.status || 400).send({
                    code: error.code || "reset-password-failed",
                    message: error.message,
                });
            }

            return reply.send({ message: "Password has been reset successfully" });
        } catch (err) {
            console.error("Unexpected error resetting password:", err);
            return reply.status(500).send({ error: "Internal server error" });
        }
    });
};

export default authRoute;
