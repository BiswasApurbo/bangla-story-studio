import type { Story } from "@/lib/schema";

export type ScriptFormat = "txt" | "md";

/** The narration in act order. Act text is copied exactly as typed; empty acts are left out. */
export function buildScript(story: Story, format: ScriptFormat, headings: boolean): string {
  const md = format === "md";
  const parts = [md ? `# ${story.title || "Untitled story"}` : story.title || "Untitled story"];
  if (md && story.logline) parts.push(`> ${story.logline.replace(/\n/g, "\n> ")}`);
  story.acts.forEach((act, i) => {
    if (act.content.trim() === "") return;
    if (headings) {
      const title = [act.titleBn, act.titleEn].filter(Boolean).join(" · ") || "Untitled act";
      parts.push(`${md ? "## " : ""}${i + 1}. ${title}`);
    }
    parts.push(act.content);
  });
  return `${parts.join("\n\n")}\n`;
}
