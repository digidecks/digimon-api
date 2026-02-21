// ...existing code...
export type JWTPayload = {
    sub: string;
    jti: string;
    userId: string;
    roles?: string[];
    type: "access" | "refresh";
    // add other fields if needed
};