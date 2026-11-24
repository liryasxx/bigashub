import "./src/config/env.js";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "src/models/schema.prisma",

  migrations: {
    path: "prisma/migrations",
  },

  datasource: {
    url:
      process.env.DATABASE_URL ||
      "postgresql://postgres:postgres@127.0.0.1:54329/bigasan?sslmode=disable",
  },
});
