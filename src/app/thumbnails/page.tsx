import type { Metadata } from "next";
import { Thumbnails } from "@/components/thumbnails/thumbnails";

export const metadata: Metadata = { title: "Thumbnails" };

export default function Page() {
  return <Thumbnails />;
}
