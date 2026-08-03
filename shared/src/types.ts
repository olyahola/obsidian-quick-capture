import { z } from "zod";

export const CaptureOptionsSchema = z.object({
  includeUrl: z.boolean().default(true),
  includeTitle: z.boolean().default(true),
  includeContent: z.boolean().default(false),
  includeSelection: z.boolean().default(true),
  includeMarkdown: z.boolean().default(false),
  includeImages: z.boolean().default(false)
});
export type CaptureOptions = z.infer<typeof CaptureOptionsSchema>;

export const CapturePayloadSchema = z.object({
  type: z.enum(["page", "selection", "link", "image", "note"]).default("page"),
  title: z.string().default(""),
  url: z.string().default(""),
  selectedText: z.string().default(""),
  content: z.string().default(""),
  markdown: z.string().default(""),
  imageUrl: z.string().default(""),
  options: CaptureOptionsSchema.default({})
});
export type CapturePayload = z.infer<typeof CapturePayloadSchema>;

export const SaveRequestSchema = z.object({
  mode: z.enum(["create", "append"]).default("create"),
  folder: z.string().default("Inbox"),
  filename: z.string().optional(),
  payload: CapturePayloadSchema
});
export type SaveRequest = z.infer<typeof SaveRequestSchema>;

export interface SaveResponse { success: boolean; path?: string; error?: string; }
export interface ListResponse { success: boolean; items: string[]; error?: string; }
export interface HealthResponse { status: string; version: string; vault: string; }
