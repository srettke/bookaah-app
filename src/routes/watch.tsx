import { createFileRoute } from "@tanstack/react-router";

import { WatchPage } from "@/components/site/WatchPage";

export const Route = createFileRoute("/watch")({
  head: () => ({
    meta: [
      { title: "See Bookaah in action in under 90 seconds" },
      {
        name: "description",
        content:
          "Watch an assistant book clients by text while she's at the beach. Bookaah: a work number and an AI booking assistant, from 20c a message.",
      },
    ],
  }),
  component: WatchPage,
});
