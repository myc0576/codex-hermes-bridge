import { z } from "zod";
import type { DelegateInput, StartRunInput } from "./types.js";
export declare const isAbsoluteAnyPlatform: (value: string) => boolean;
export declare const delegateInputSchema: z.ZodObject<{
    task: z.ZodString;
    cwd: z.ZodString;
    instructions: z.ZodOptional<z.ZodString>;
    sessionKey: z.ZodOptional<z.ZodString>;
    timeoutMs: z.ZodDefault<z.ZodNumber>;
    includeEvents: z.ZodDefault<z.ZodBoolean>;
}, z.core.$strip>;
export declare const startRunInputSchema: z.ZodObject<{
    cwd: z.ZodString;
    task: z.ZodString;
    instructions: z.ZodOptional<z.ZodString>;
    sessionKey: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const runIdInputSchema: z.ZodObject<{
    runId: z.ZodString;
}, z.core.$strip>;
export declare const getEventsInputSchema: z.ZodObject<{
    runId: z.ZodString;
    timeoutMs: z.ZodDefault<z.ZodNumber>;
    maxEvents: z.ZodDefault<z.ZodNumber>;
}, z.core.$strip>;
export declare const healthInputSchema: z.ZodObject<{
    cwd: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare function parseDelegateInput(input: unknown): DelegateInput;
export declare function parseStartRunInput(input: unknown): StartRunInput;
