import type { Metadata } from "next";
import { UploadQueue } from "@/components/queue/upload-queue";

export const metadata: Metadata = { title: "Upload queue" };

export default function Page() {
  return <UploadQueue />;
}
