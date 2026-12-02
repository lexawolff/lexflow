import {
  z,
} from "zod";

export const waitlistSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe o seu nome.")
    .max(100, "Use um nome com até 100 letras."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Informe um e-mail válido.")
    .email("Informe um e-mail válido."),
});
