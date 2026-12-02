-- Lista de espera da página inicial: quem pediu para ser avisado quando o
-- cadastro abrir. Guarda só nome e e-mail.

-- CreateTable
CREATE TABLE "WaitlistEntry" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notifiedAt" TIMESTAMP(3),

    CONSTRAINT "WaitlistEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WaitlistEntry_email_key" ON "WaitlistEntry"("email");

-- CreateIndex
CREATE INDEX "WaitlistEntry_notifiedAt_createdAt_idx" ON "WaitlistEntry"("notifiedAt", "createdAt");

-- Mesma regra das demais tabelas (20261117120000_enable_rls_all_tables):
-- sem acesso pela API pública do Supabase; o Prisma (dono) não é afetado.
ALTER TABLE "WaitlistEntry" ENABLE ROW LEVEL SECURITY;
