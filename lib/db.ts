import { Pool } from "pg";

declare global { var campusPool: Pool | undefined; }

export const db = global.campusPool ?? new Pool({ connectionString: process.env.DATABASE_URL });
if (process.env.NODE_ENV !== "production") global.campusPool = db;
