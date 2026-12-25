import type { Metadata } from "next";
import { BeatSheet } from "@/components/stories/beat-sheet";

export const metadata: Metadata = { title: "Beat sheet" };

export default function Page() {
  return <BeatSheet />;
}
