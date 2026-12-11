import { createFileRoute } from "@tanstack/react-router";

import { ServicesEditor } from "@/components/app/services-editor";
import { PageTitle } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/app/services")({
  head: () => ({ meta: [{ title: "Services — Bookaah" }] }),
  component: () => (
    <>
      <PageTitle title="Services" />
      <ServicesEditor />
    </>
  ),
});
