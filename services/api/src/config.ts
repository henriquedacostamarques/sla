import { config as loadDotEnv } from "dotenv";
import { z } from "zod";

loadDotEnv();

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-5-mini"),
  OPENAI_VISION_MODEL: z.string().default("gpt-5-mini"),
  AI_PROVIDER: z.enum(["heuristic", "openai"]).default("heuristic"),
  REPOSITORY_PROVIDER: z.enum(["memory", "supabase"]).default("memory"),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  STORAGE_PROVIDER: z.enum(["local", "supabase"]).default("local"),
  SUPABASE_STORAGE_BUCKET: z.string().default("raw-assets"),
});

export type AppConfig = z.infer<typeof EnvSchema>;

export const config = EnvSchema.parse(process.env);
