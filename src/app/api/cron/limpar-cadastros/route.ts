import type {
  NextRequest,
} from "next/server";

import {
  deleteExpiredUnconfirmedSignups,
} from "@/features/auth/lib/signup-cleanup";

import {
  deleteOldWaitlistEntries,
} from "@/features/home/services/waitlist";

import {
  runCronJob,
} from "@/lib/cron-route";

export const dynamic = "force-dynamic";

export function GET(
  request: NextRequest,
) {
  return runCronJob(
    request,
    "limpar cadastros não confirmados e a lista de espera",
    async () => {
      // Uma falha na lista de espera não impede a limpeza dos cadastros.
      const waitlist = await deleteOldWaitlistEntries().catch(() => {
        console.error("Falha ao limpar a lista de espera.");
        return { deleted: -1 };
      });

      return {
        ...(await deleteExpiredUnconfirmedSignups()),
        waitlist,
      };
    },
  );
}
