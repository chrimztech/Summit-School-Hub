import { createFileRoute } from "@tanstack/react-router";
import SignInPage from "@/components/SignInPage";
import { DEFAULT_SCHOOL_NAME } from "@/components/SchoolBrand";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Sign in — " + DEFAULT_SCHOOL_NAME }] }),
  component: SignInPage,
});
