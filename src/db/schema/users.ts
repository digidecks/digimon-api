import { pgTable, uuid, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  supabaseSub: uuid('supabase_sub').primaryKey(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  tag: text('tag').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  role: text('role').array().notNull().default(['user']),
},
  (table) => [
    uniqueIndex('users_display_name_tag_key').on(
      table.displayName,
      table.tag
    ),
    uniqueIndex('users_email_key').on(
      table.email,
    ),
  ]
);
