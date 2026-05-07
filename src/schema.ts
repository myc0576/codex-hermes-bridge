import path from "node:path";
import { z } from "zod";
import type { DelegateInput, StartRunInput } from "./types.js";

const MIN_TIMEOUT_MS = 1_000;
const MAX_TIMEOUT_MS = 24 * 60 * 60 * 1_000;
const DEFAULT_TIMEOUT_MS = 30 * 60 * 1_000;

export const isAbsoluteAnyPlatform = (value: string): boolean =>
  path.isAbsolute(value) || path.win32.isAbsolute(value) || path.posix.isAbsolute(value);

const absoluteCwd = z
  .string()
  .min(1, "cwd is required")
  .refine(isAbsoluteAnyPlatform, "cwd must be an absolute path");

export const delegateInputSchema = z.object({
  task: z.string().trim().min(1, "task is required"),
  cwd: absoluteCwd,
  instructions: z.string().trim().min(1).optional(),
  sessionKey: z.string().trim().min(1).optional(),
  timeoutMs: z
    .number()
    .int()
    .min(MIN_TIMEOUT_MS, `timeoutMs must be at least ${MIN_TIMEOUT_MS}`)
    .max(MAX_TIMEOUT_MS, `timeoutMs must be at most ${MAX_TIMEOUT_MS}`)
    .default(DEFAULT_TIMEOUT_MS),
  includeEvents: z.boolean().default(true)
});

export const startRunInputSchema = delegateInputSchema.pick({
  task: true,
  cwd: true,
  instructions: true,
  sessionKey: true
});

export const runIdInputSchema = z.object({
  runId: z.string().trim().min(1, "runId is required")
});

export const getEventsInputSchema = runIdInputSchema.extend({
  timeoutMs: z.number().int().min(MIN_TIMEOUT_MS).max(MAX_TIMEOUT_MS).default(DEFAULT_TIMEOUT_MS),
  maxEvents: z.number().int().min(1).max(1_000).default(200)
});

export const healthInputSchema = z.object({
  cwd: absoluteCwd.optional()
});

export function parseDelegateInput(input: unknown): DelegateInput {
  return delegateInputSchema.parse(input);
}

export function parseStartRunInput(input: unknown): StartRunInput {
  return startRunInputSchema.parse(input);
}
