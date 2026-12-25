import type { Metadata } from "next";
import { StoryList } from "@/components/stories/story-list";

export const metadata: Metadata = { title: "Stories" };

export default function Page() {
  return <StoryList />;
}
