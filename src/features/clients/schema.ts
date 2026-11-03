import { z } from "zod";

const optionalEmail = z
  .string()
  .trim()
  .max(200)
  .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address, or leave it blank.");

export const clientFormSchema = z.object({
  name: z.string().trim().min(1, "Enter the client's name.").max(200, "Keep the name under 200 characters."),
  email: optionalEmail,
  phone: z.string().trim().max(50),
  address: z.string().trim().max(1000),
  taxId: z.string().trim().max(50),
  notes: z.string().trim().max(5000),
});

export type ClientFormValues = z.infer<typeof clientFormSchema>;

export const emptyClientValues: ClientFormValues = {
  name: "",
  email: "",
  phone: "",
  address: "",
  taxId: "",
  notes: "",
};
