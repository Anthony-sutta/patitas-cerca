import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.ts";

// Adaptador de PostgreSQL (Prisma ORM 7)
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL
});

// Una única instancia de Prisma Client para todo el backend
const prisma = new PrismaClient({ adapter });

export { prisma };
