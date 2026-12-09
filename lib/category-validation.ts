import { z } from 'zod';

export const categoryInputSchema = z.object({
  name: z.object({ en: z.string().trim().min(1).max(150), ar: z.string().trim().min(1).max(150) }),
  code: z.string().max(100).optional(),
  enabled: z.boolean(),
});
