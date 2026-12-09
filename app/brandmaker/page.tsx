import { redirect } from "next/navigation";

/**
 * The piece was named Brandmaker, and stood here, until 2026-12-07. It is the
 * Damascus Machine now, at /damascus-machine (app/damascus-machine/page.tsx),
 * and an old link is sent on to it, with the brand it names after the #.
 */
export default function BrandmakerPage() {
  redirect("/damascus-machine");
}
