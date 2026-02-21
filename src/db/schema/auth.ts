import { pgTable, uuid, text, timestamp, boolean, index, primaryKey } from 'drizzle-orm/pg-core';
import { users } from './users';

export const sessions = pgTable('sessions', {
    userId: uuid('user_id').primaryKey().references(() => users.supabaseSub, { onDelete: 'cascade' }),
    jti: uuid('jti').notNull(),
    type: text('type').notNull(),
    token: text('token').notNull(),
    issuedAt: timestamp('issued_at').notNull().defaultNow(),
    expiresAt: timestamp('expires_at').notNull(),
    revoked: boolean('revoked').notNull().default(false),
},
    (table) => [
        primaryKey({ columns: [table.userId, table.jti] }),
        index('idx_sessions_user_id').on(table.userId),
    ]
);