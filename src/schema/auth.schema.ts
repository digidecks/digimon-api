import { FromSchema } from "json-schema-to-ts";

export const signUpUserSchema = {
    type: "object",
    required: ["email", "password", "displayName", "role"],
    properties: {
        email: { type: "string", format: "email" },
        password: { type: "string", minLength: 8 },
        displayName: { type: "string" },
        role: {
            type: "array",
            items: {
                type: "string",
                enum: ["user", "admin", "guest"]
            }
        }
    }
} as const;

export const confirmUserSchema = {
    type: "object",
    required: ["id", "email", "displayName", "role"],
    properties: {
        id: { type: "string" },
        email: { type: "string", format: "email" },
        displayName: { type: "string" },
        role: {
            type: "array",
            items: {
                type: "string",
                enum: ["user", "admin", "guest"]
            }
        }
    }
} as const;

export const signInSchema = {
    type: "object",
    required: ["credentials"],
    properties: {
        credentials: {
            type: "object",
            properties: {
                email: { type: "string", format: "email" },
                password: { type: "string", minLength: 8 }
            },
            required: ["email", "password"]
        },
        persist: { type: "boolean", default: false }
    }
} as const;

export const signOutSchema = {
    type: "object",
    required: ["id"],
    properties: {
        id: { type: "string" }
    }
} as const

export const resendConfirmationSchema = {
    type: "object",
    required: ["email"],
    properties: {
        email: { type: "string", format: "email" }
    }
} as const;

export const resetPasswordSchema = {
    type: "object",
    required: ["email"],
    properties: {
        email: { type: "string", format: "email" }
    }
} as const;

export const changePasswordSchema = {
    type: "object",
    required: ["accessToken", "newPassword"],
    properties: {
        accessToken: { type: "string" },
        newPassword: { type: "string", minLength: 8 }
    }
} as const;

export type SignUpUserBody = FromSchema<typeof signUpUserSchema>;

export type ConfirmUserBody = FromSchema<typeof confirmUserSchema>;

export type SignInBody = FromSchema<typeof signInSchema>;

export type SignOutBody = FromSchema<typeof signOutSchema>;

export type ResendConfirmationBody = FromSchema<typeof resendConfirmationSchema>;

export type ResetPasswordBody = FromSchema<typeof resetPasswordSchema>;

export type ChangePasswordBody = FromSchema<typeof changePasswordSchema>;