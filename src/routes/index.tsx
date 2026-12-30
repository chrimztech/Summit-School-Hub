import { createFileRoute } from "@tanstack/react-router";
import LandingPage from "@/components/LandingPage";
import { DEFAULT_SCHOOL_NAME } from "@/components/SchoolBrand";
import { api } from "@/lib/api";

export const Route = createFileRoute("/")({
  head: (ctx) => {
    const name =
      (ctx as unknown as { loaderData?: { landing?: { name?: string } | null } }).loaderData?.landing
        ?.name || DEFAULT_SCHOOL_NAME;
    return {
      meta: [
        { title: name + " — A place to grow" },
        {
          name: "description",
          content:
            "A place for curious minds, strong values and room to grow. Discover our school, explore admissions and connect with our team.",
        },
      ],
    };
  },
  // Fetch the public landing content during SSR so the hero heading, text and photo render correctly
  // in the first HTML instead of flashing the built-in defaults before the browser swaps them in.
  loader: async ({ context }) => {
    try {
      const landing = await context.queryClient.ensureQueryData({
        queryKey: ["public-landing"],
        queryFn: () => api.public.landing(),
        staleTime: 60_000,
      });
      return { landing };
    } catch {
      return { landing: null };
    }
  },
  component: LandingPage,
});
