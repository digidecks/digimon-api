import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { pgTableCreator } from 'drizzle-orm/pg-core';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export const db = drizzle(pool);

export const pg = pgTableCreator((name) => name);

export type DbClient = typeof db;