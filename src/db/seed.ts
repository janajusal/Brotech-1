import 'dotenv/config';
import { createNeonDb } from './neon';
import { seedDatabase } from '../server/seed-runner';

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('DATABASE_URL is not set. Add it to .env or .dev.vars before running db:seed.');
    process.exit(1);
  }
  const db = createNeonDb(databaseUrl);
  const res = await seedDatabase(db, {
    DATABASE_URL: databaseUrl,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
  });
  console.log('Seed result:', res);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
