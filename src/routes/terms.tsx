import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/site/LegalPage";
import { legalDoc, legalHead } from "@/lib/legal";

export const Route = createFileRoute("/terms")({
  head: () => legalHead("/terms"),
  component: () => <LegalPage doc={legalDoc("/terms")} />,
});
