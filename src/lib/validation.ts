import { z } from "zod";
import type { TableName } from "./types";

const title = z.string().trim().min(1, "Please add a title.").max(200, "Please keep this under 200 characters.");
const optionalDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.").nullable().optional();
const nonNeg = z.number().finite().min(0, "Use a positive number.").nullable().optional();

const schemas: Partial<Record<TableName, z.ZodTypeAny>> = {
  wishlist_items: z.object({
    title: z.string().trim().min(1, "Write a few words about your dream.").max(300),
    image_url: z.string().regex(/^(https:\/\/|data:image\/)/, "Images must be an https:// link or an uploaded image.").max(2_000_000, "That image is too large.").nullable().optional(),
  }).passthrough(),
  goals: z.object({
    title,
    target_date: optionalDate,
    cost: nonNeg,
    target_value: nonNeg,
    current_value: nonNeg,
    manual_progress: z.number().int().min(0).max(100).optional(),
  }).passthrough(),
  themes: z.object({ name: z.string().trim().min(1, "Name your theme.").max(80) }).passthrough(),
  life_categories: z.object({ name: z.string().trim().min(1, "Name your category.").max(80) }).passthrough(),
  milestones: z.object({ title, month: z.number().int().min(1).max(12).nullable().optional(), due_date: optionalDate }).passthrough(),
  activities: z.object({ title, scheduled_date: optionalDate, due_date: optionalDate, duration_minutes: z.number().int().min(0).max(1440).nullable().optional() }).passthrough(),
  recurring_activities: z.object({ title, start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a start date."), end_date: optionalDate }).passthrough(),
  accountability_partners: z.object({ name: z.string().trim().min(1, "Add their name.").max(120) }).passthrough(),
  checkins: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.") }).passthrough(),
  prayers: z.object({ body: z.string().trim().min(1, "Write your prayer.").max(20_000) }).passthrough(),
};

/** Validates the fields being written. Returns a friendly message, or null when valid. */
export function validateRow(table: TableName, fields: Record<string, unknown>, partial: boolean): string | null {
  const schema = schemas[table];
  if (!schema) return null;
  const s = partial && schema instanceof z.ZodObject ? schema.partial() : schema;
  const r = s.safeParse(fields);
  return r.success ? null : r.error.issues[0]?.message ?? "Please check this entry.";
}
