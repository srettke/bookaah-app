import { createFileRoute } from "@tanstack/react-router";

import { StartPage } from "@/components/site/StartPage";

export const Route = createFileRoute("/start")({
  head: () => ({
    meta: [
      { title: "Start taking bookings with Bookaah" },
      {
        name: "description",
        content:
          "Step by step: get your Bookaah number, put it on your ads, set your menu and hours, and switch your assistant on.",
      },
    ],
  }),
  component: StartPage,
});
