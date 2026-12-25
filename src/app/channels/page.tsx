import type { Metadata } from "next";
import { Channels } from "@/components/channels";

export const metadata: Metadata = { title: "Channels" };

export default function Page() {
  return <Channels />;
}
