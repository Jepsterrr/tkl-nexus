import { z } from 'zod';

// Arrangerande sektion; 'general' = kårgemensamt
export const SectionSchema = z.enum(['data', 'geo', 'i', 'maskin', 'general']);
export type Section = z.infer<typeof SectionSchema>;

// Firestore Event schema (client-side shape)
export const EventSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(120),
  titleEn: z.string().max(120).optional(),
  description: z.string().max(2000),
  descriptionEn: z.string().max(2000).optional(),
  // Enbart Z-suffix (UTC) tillåts — datumen jämförs lexikografiskt i
  // Firestore-queries (endDate >=), vilket bara är korrekt om alla
  // strängar delar samma offsetformat.
  date: z.string().datetime(),
  endDate: z.string().datetime(),
  location: z.string().min(1).max(120),
  tags: z.array(z.string()).default([]),
  section: SectionSchema,
  published: z.boolean(),
  createdAt: z.string().datetime(),
});

export type TKLEvent = z.infer<typeof EventSchema>;

// Admin form schema — samma som EventSchema men utan id och createdAt
export const EventFormSchema = EventSchema.omit({ id: true, createdAt: true });
export type EventFormData = z.infer<typeof EventFormSchema>;
