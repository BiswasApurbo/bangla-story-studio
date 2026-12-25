import type { Metadata } from "next";
import { CrossPostPage } from "@/components/crosspost/cross-post";

export const metadata: Metadata = { title: "Cross-post" };

export default function Page() {
  return <CrossPostPage />;
}
