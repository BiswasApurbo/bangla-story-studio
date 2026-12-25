import type { Metadata } from "next";
import { Scenes } from "@/components/stories/scenes";

export const metadata: Metadata = { title: "Shot list" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Scenes key={id} storyId={id} />;
}
