import { createFileRoute } from "@tanstack/react-router";

import { BookaahPage } from "@/components/site/BookaahPage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bookaah — the AI booking assistant that never sleeps" },
      {
        name: "description",
        content:
          "Ditch the second phone. Bookaah gives you a dedicated work number and an AI assistant that texts like you, books like you and never sleeps. From 20c a message, 0% commission.",
      },
      { property: "og:title", content: "Bookaah — Aah, bookings taken care of." },
      {
        property: "og:description",
        content:
          "A dedicated work number and an AI booking assistant that texts like you and never sleeps. No SIM, no commission.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <BookaahPage />;
}
