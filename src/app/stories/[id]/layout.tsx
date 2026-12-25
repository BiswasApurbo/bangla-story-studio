import { StoryFrame } from "@/components/stories/story-frame";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <StoryFrame>{children}</StoryFrame>;
}
