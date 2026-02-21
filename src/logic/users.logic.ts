import { users } from "../db/schema/users";
import { eq, and } from "drizzle-orm";
import { DbClient } from "../db/db";

const generateTag = (): string => {
  return String(Math.floor(1000 + Math.random() * 9000)); // 4-digit
}


export const getUser = async (db: DbClient, { supabaseSub }: {
  supabaseSub: string;
}) => {
    try {
        const [user] = await db
        .select()
        .from(users)
        .where(eq(
            users.supabaseSub,
            supabaseSub
        ))
        return user;
    } catch (err: any) {
        throw err;
    }
}

export const createUserWithTag = async (db: DbClient, { supabaseSub, email, displayName, role }: {
  supabaseSub: string;
  email: string;
  displayName: string;
  role: string[];
}) => {
  let tag: string;
  let inserted;

  for (let i = 0; i < 5; i++) { // try up to 5 times
    tag = generateTag();
    try {
      const [user] = await db
        .insert(users)
        .values({
          supabaseSub,
          email,
          displayName,
          tag,
          role
        })
        .returning();
      inserted = user;
      break;
    } catch (err: any) {
      if (err.code === "23505") {
        // unique_violation (Postgres)
        continue; // retry
      }
      throw err;
    }
  }

  if (!inserted) {
    throw new Error("Failed to generate unique username+tag after 5 attempts");
  }

  return inserted;
}
