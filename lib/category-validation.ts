import { z } from 'zod';

export const categoryInputSchema = z.object({
  name: z.object({ en: z.string().trim().min(1).max(150), ar: z.string().trim().min(1).max(150) }),
  code: z.string().min(1).max(100),
  enabled: z.boolean(),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  keepImage: z.boolean().optional(),
});
