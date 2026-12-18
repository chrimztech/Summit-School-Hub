import { createFileRoute } from "@tanstack/react-router";
import LandingPage from "@/components/LandingPage";
import { DEFAULT_SCHOOL_NAME } from "@/components/SchoolBrand";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: DEFAULT_SCHOOL_NAME + " — A place to grow" },
      {
        name: "description",
        content:
          "A place for curious minds, strong values and room to grow. Discover our school, explore admissions and connect with our team.",
      },
    ],
  }),
  component: LandingPage,
});
