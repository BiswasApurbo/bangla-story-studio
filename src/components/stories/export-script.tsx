"use client";

import { useState } from "react";
import type { Story } from "@/lib/schema";
import { slugify } from "@/lib/text";
import { toast } from "@/lib/toast";
import { Button, Checkbox, Dialog, Icon, Segmented, TextArea, copyText, downloadFile } from "../ui";
import { buildScript, type ScriptFormat } from "./script";

export function ExportScript({ story }: { story: Story }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button small onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Icon name="download" className="size-4" /> Export script
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Export script" wide>
        <ExportForm story={story} />
      </Dialog>
    </>
  );
}

function ExportForm({ story }: { story: Story }) {
  const [format, setFormat] = useState<ScriptFormat>("txt");
  const [headings, setHeadings] = useState(true);
  const written = story.acts.filter((a) => a.content.trim() !== "").length;
  if (written === 0) return <p className="text-muted">No act has any text yet. Write one and the script appears here.</p>;
  const script = buildScript(story, format, headings);
  return (
    <div className="space-y-4">
      <p className="text-muted">
        {written} of {story.acts.length} acts have text. {written < story.acts.length && "Empty acts are left out."}
      </p>
      <Segmented
        label="Format"
        value={format}
        onValue={setFormat}
        options={[{ value: "txt", label: "Plain text (.txt)" }, { value: "md", label: "Markdown (.md)" }]}
      />
      <Checkbox label="Include act titles" checked={headings} onValue={setHeadings} />
      <TextArea
        label="Preview" readOnly rows={8} value={script} onValue={() => {}}
        inputClassName="font-story max-h-72 overflow-y-auto leading-loose"
      />
      <div className="flex flex-wrap justify-end gap-2">
        <Button onClick={() => copyText(script, "Script copied")}>
          <Icon name="copy" /> Copy
        </Button>
        <Button
          variant="primary"
          onClick={() => {
            downloadFile(`${slugify(story.title, "story")}.${format}`, script, format === "md" ? "text/markdown" : "text/plain");
            toast("Script downloaded");
          }}
        >
          <Icon name="download" /> Download .{format}
        </Button>
      </div>
    </div>
  );
}
