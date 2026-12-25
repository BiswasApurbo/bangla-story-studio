import {
  emptyData,
  type AppData,
  type Channel,
  type Character,
  type Location,
  type QueueItem,
  type Story,
  type SymbolicObject,
  type ThumbnailDesign,
} from "./schema";
import { addDays, dateKey } from "./time";
import { createStory } from "./templates";
import { generateScenes } from "./scenes";

/**
 * Original sample content, marked `demo` so it can be removed in one click.
 * It contains no views or subscribers: analytics only ever hold numbers the
 * user typed in.
 */

const COMPASS = "demo_sym_compass";

const FAMILY_TEXT: Record<string, { content: string; fields: Record<string, string>; symbols?: string[] }> = {
  hook: {
    fields: { symbol: COMPASS, insult: "এই মরচে ধরা বাক্সের মতোই তোমাদের কপাল।", insulter: "বড় ফুফু রওশন" },
    content: `বিয়েবাড়ির উঠোনে তখন আলো আর সানাইয়ের শব্দ। উপহারের টেবিলে ঝকঝকে মোড়কের পাশে নীলা চুপচাপ রাখল একটা পুরোনো টিনের জ্যামিতি বাক্স। ঢাকনায় মরচে, এক কোণে লাল সুতো বাঁধা।
রওশন ফুফু: “এটা কী এনেছিস? এই মরচে ধরা বাক্সের মতোই তোমাদের কপাল।”
চারপাশে হাসির ঢেউ উঠল। বাবা মাথা নিচু করে পাঞ্জাবির হাতার ছেঁড়া সুতোটা লুকালেন। মা নীলার হাতটা শক্ত করে ধরলেন। নীলা কিছু বলল না। শুধু বাক্সটা আবার ব্যাগে তুলে নিল। কেউ জানল না, ঐ বাক্সের ভেতরে কম্পাস ছিল না, ছিল একটা ভাঁজ করা কাগজ। আর সেই কাগজের জবাব দিতে নীলার লেগে যাবে এগারো বছর।`,
  },
  childhood: {
    fields: { routine: "বাবার সঙ্গে ভোরবেলা নৌকার পাম্প সারানো", lack: "নিজের একটা পড়ার টেবিল" },
    symbols: [COMPASS],
    content: `কাঁসাইতলা গ্রামে নীলাদের ঘরটা ছিল ঘাটের একেবারে শেষ মাথায়। বাবা কাশেম মিয়া নৌকার ইঞ্জিন আর সেচের পাম্প সারাতেন। ভোরের আজানের পর বাবা যন্ত্র খুলতেন, আর নীলা পাশে বসে একটা একটা করে নাট-বল্টু সাজিয়ে রাখত।
কাশেম মিয়া: “যন্ত্র কখনো মিথ্যে বলে না, মা। কান পাতলে সে নিজেই বলে দেয় কোথায় ব্যথা।”
নীলার নিজের পড়ার টেবিল ছিল না। উল্টো করা মাছের ঝুড়ির ওপর খাতা রেখে সে অঙ্ক করত। ক্লাস সিক্সে ওঠার দিন বাবা হাট থেকে একটা জ্যামিতি বাক্স আনলেন। দোকানদার পুরোনো বলে অর্ধেক দাম রেখেছিল। নীলা ঢাকনায় লাল সুতো বেঁধে বলেছিল, এটা আর কারও সঙ্গে বদলাবে না। সেই রাতে হারিকেনের আলোয় সে প্রথমবার একটা নিখুঁত বৃত্ত আঁকল, আর বাবা সেটা বেড়ায় টাঙিয়ে রাখলেন।`,
  },
  exam: {
    fields: { exam: "এসএসসি", result: "জিপিএ ৩.৮৯", rivalResult: "জিপিএ ৫.০০" },
    content: `এসএসসির ফল বেরোল বৃষ্টির দিনে। বাজারের কম্পিউটারের দোকানে তিরিশ জনের ভিড়। নীলার রোল নম্বর টাইপ করতে দোকানি দুবার ভুল করল। তৃতীয়বারে পর্দায় ভেসে উঠল, জিপিএ ৩.৮৯।
একই পর্দায় একটু পরেই উঠল ফুফাতো ভাই তানভীরের ফল, জিপিএ ৫.০০। দোকানের ভেতরে হাততালি পড়ল। নীলা ভেজা ছাতাটা বন্ধ করে আবার খুলল, যেন তার কোথাও যাওয়ার কথা ছিল। পরীক্ষার আগের সাত রাত সে জ্বরে ভোগা মায়ের পাশে জেগেছিল। কিন্তু মার্কশিটে সেই সাত রাতের কোনো ঘর নেই।`,
  },
};

const DEMO = "2026-01-01T00:00:00.000Z";

function channel(c: Partial<Channel> & Pick<Channel, "id" | "name" | "type" | "colorSlot">): Channel {
  return {
    handle: "", tiktokHandle: "", madeForKidsDefault: false, dailyCap: 3, dailyGoal: 1, cooldownMinutes: 0,
    limitedUntil: null, crossPost: true, notes: "", demo: true, createdAt: DEMO, ...c,
  };
}

export function demoData(now: Date): AppData {
  const today = dateKey(now);
  const ago = (hours: number) => new Date(now.getTime() - hours * 3_600_000).toISOString();

  const channels: Channel[] = [
    channel({
      id: "demo_ch_story", name: "উঠোনের গল্প", type: "story", colorSlot: 0,
      handle: "@uthoner-golpo-demo", tiktokHandle: "@uthonergolpo.demo", dailyCap: 3, dailyGoal: 1, cooldownMinutes: 60,
      notes: "Demo channel. Long family stories plus Shorts cut from them.",
    }),
    channel({
      id: "demo_ch_kids", name: "টুকটুকির ঝুড়ি", type: "kids", colorSlot: 1,
      handle: "@tuktukir-jhuri-demo", madeForKidsDefault: true, dailyCap: 2, dailyGoal: 1, crossPost: false,
      notes: "Demo channel. Made for kids by default, never cross-posted.",
    }),
    channel({
      id: "demo_ch_agro", name: "মাঠের পাঠ", type: "other", colorSlot: 2,
      handle: "@mather-path-demo", tiktokHandle: "@matherpath.demo", dailyCap: 4, dailyGoal: 1,
      notes: "Demo channel. Short farming explainers.",
    }),
  ];

  const base = { demo: true, createdAt: DEMO, doNotReuse: false, doNotReuseReason: "" };
  const characters: Character[] = [
    {
      ...base, id: "demo_char_nila", name: "নীলা", role: "নায়িকা", age: "১২ → ২৭",
      designNotes: "Round face, one thick braid, ink stain on the right thumb in every age.",
      voiceNotes: "Soft, never raises her voice. Pauses before answering.",
      palette: ["#1f4e79", "#e8b04a", "#7a3b2e"], doNotReuse: true,
      doNotReuseReason: "Lead of এক বাক্স বৃত্ত. Do not cast in another story.",
    },
    {
      ...base, id: "demo_char_kashem", name: "কাশেম মিয়া", role: "বাবা", age: "৪৫ → ৬০",
      designNotes: "Thin, oil-marked hands, faded green lungi, pencil behind the ear.",
      voiceNotes: "Slow river-side accent, warm.", palette: ["#4b6b45", "#c9b48a", "#3a2f2a"],
    },
    {
      ...base, id: "demo_char_rowshan", name: "রওশন ফুফু", role: "বড় ফুফু", age: "৫০",
      designNotes: "Starched maroon saree, heavy bangles that click before she speaks.",
      voiceNotes: "Polite and sharp.", palette: ["#6d1f35", "#d9a441", "#f3e3d3"],
    },
    {
      ...base, id: "demo_char_tuktuki", name: "টুকটুকি", role: "শিশুদের বন্ধু", age: "৪",
      designNotes: "A small yellow weaver bird with a blue scarf and a basket bigger than herself.",
      voiceNotes: "Bright, leaves two seconds for answers.", palette: ["#f4c430", "#3a7bd5", "#ffffff"],
    },
  ];
  const locations: Location[] = [
    {
      ...base, id: "demo_loc_ghat", name: "কাঁসাইতলা ঘাট", mood: "ভোর, কুয়াশা",
      description: "Last house on the ghat. Upturned boat, pump parts on a jute mat.", palette: ["#7d9aa5", "#c7b89a", "#39505c"],
    },
    {
      ...base, id: "demo_loc_wedding", name: "বিয়েবাড়ির উঠোন", mood: "রাত, রঙিন আলো",
      description: "Marigold strings, a long gift table, plastic chairs in rows.", palette: ["#e08a1e", "#8c1c3a", "#2a1838"],
    },
  ];
  const symbols: SymbolicObject[] = [
    {
      ...base, id: COMPASS, name: "মরচে ধরা জ্যামিতি বাক্স",
      meaning: "What others call bad luck is where her skill began.",
      designNotes: "Dented tin, red thread on one corner. Same dent in every shot.",
    },
    {
      ...base, id: "demo_sym_basket", name: "টুকটুকির ঝুড়ি",
      meaning: "Sharing: it fills up only when friends help.", designNotes: "Woven, one blue strand.",
    },
  ];

  const family: Story = {
    ...createStory({ templateId: "family", title: "এক বাক্স বৃত্ত", channelId: "demo_ch_story", now }),
    id: "demo_story_family", demo: true, stage: "beats",
    logline: "ঘাটের মিস্ত্রির মেয়ে নীলার মরচে ধরা জ্যামিতি বাক্স নিয়ে সবাই হেসেছিল। এগারো বছর পর সেই বাক্সটাই জবাব দিল।",
    moral: "যে জিনিসে মানুষ তোমার অভাব দেখে, সেখানেই হয়তো তোমার শুরু।",
  };
  family.acts = family.acts.map((a, i) => {
    const text = FAMILY_TEXT[a.key];
    const act = { ...a, id: `demo_act_family_${i}` };
    if (!text) return act;
    return {
      ...act,
      content: text.content,
      symbolIds: text.symbols ?? [],
      fields: a.fields.map((f) => ({ ...f, value: text.fields[f.key] ?? "" })),
    };
  });
  const pace = { wpm: 130, sentencePause: 0.4 };
  const visuals = [
    "Wide: wedding yard at night. Slow push to the gift table and the dented tin box.",
    "Close on Nila's hand taking the box back. Laughter fades to a single shehnai note.",
  ];
  family.scenes = generateScenes(family, pace, characters, "replace").map((s, i) => ({
    ...s,
    id: `demo_scene_${i}`,
    lines: s.lines.map((l, j) => ({ ...l, id: `demo_line_${i}_${j}` })),
    visual: visuals[i] ?? "",
    characterIds: [...new Set(["demo_char_nila", ...s.characterIds])],
    locationId: s.actId === family.acts[0].id ? "demo_loc_wedding" : s.actId === family.acts[1].id ? "demo_loc_ghat" : null,
    status: i === 0 ? ("rendered" as const) : ("todo" as const),
  }));

  const kids: Story = {
    ...createStory({ templateId: "kids", title: "পাঁচটা হলুদ আম", channelId: "demo_ch_kids", now }),
    id: "demo_story_kids", demo: true, stage: "idea",
    logline: "টুকটুকির খালি ঝুড়িতে এক এক করে পাঁচটা হলুদ আম।",
  };
  kids.acts = kids.acts.map((a, i) => ({
    ...a,
    id: `demo_act_kids_${i}`,
    ...(a.key === "hello"
      ? {
          content: "হ্যালো বন্ধু! আমি টুকটুকি। আজ আমার ঝুড়িটা একদম খালি। চলো, হলুদ হলুদ আম খুঁজি। তুমি কি আমার সঙ্গে গুনবে? খুব ভালো! তাহলে চোখ বড় করে তাকাও। আম কিন্তু পাতার আড়ালে লুকোতে ভালোবাসে!",
          symbolIds: ["demo_sym_basket"],
          fields: a.fields.map((f) => ({ ...f, value: f.key === "colour" ? "হলুদ" : "আম" })),
        }
      : {}),
  }));

  const q = (item: Partial<QueueItem> & Pick<QueueItem, "id" | "channelId" | "title">): QueueItem => ({
    storyId: null, kind: "short", madeForKids: false, contentTag: "general", status: "queued", scheduledDate: null,
    uploadedAt: null, liveAt: null, url: "", notes: "", demo: true, createdAt: ago(48), ...item,
  });
  const queue: QueueItem[] = [
    q({ id: "demo_q1", channelId: "demo_ch_story", title: "এক বাক্স বৃত্ত | পূর্ণ পর্ব", kind: "main", storyId: family.id, scheduledDate: addDays(today, 2), createdAt: ago(30) }),
    q({ id: "demo_q2", channelId: "demo_ch_story", title: "যন্ত্র কখনো মিথ্যে বলে না", storyId: family.id, createdAt: ago(72) }),
    q({ id: "demo_q3", channelId: "demo_ch_story", title: "মার্কশিটে যে ঘরটা থাকে না", storyId: family.id, createdAt: ago(50) }),
    q({ id: "demo_q4", channelId: "demo_ch_story", title: "বাবার হাতের বৃত্ত", status: "live", uploadedAt: ago(28), liveAt: ago(27), createdAt: ago(90) }),
    q({ id: "demo_q5", channelId: "demo_ch_kids", title: "পাঁচটা হলুদ আম", kind: "main", storyId: kids.id, madeForKids: true, contentTag: "toddler", createdAt: ago(20) }),
    q({ id: "demo_q6", channelId: "demo_ch_agro", title: "টমেটোর পাতা কুঁকড়ে যায় কেন?", createdAt: ago(40) }),
    q({ id: "demo_q7", channelId: "demo_ch_agro", title: "টমেটোর পাতা কুঁকড়ে যায় কেন", createdAt: ago(10), notes: "Demo: a deliberate duplicate title, to show the warning." }),
    q({ id: "demo_q8", channelId: "demo_ch_agro", title: "সেচের আগে আঙুল দিয়ে মাটি দেখুন", status: "live", uploadedAt: ago(100), liveAt: ago(99), createdAt: ago(130) }),
  ];

  const thumbnails: ThumbnailDesign[] = [
    {
      id: "demo_thumb", storyId: family.id, name: "এক বাক্স বৃত্ত: A", format: "16:9", layout: "split",
      headline: "যে বাক্স দেখে সবাই হেসেছিল", amountA: "৳৪০", amountALabel: "বাক্সের দাম", amountB: "৳৮,০০,০০০", amountBLabel: "আজকের চাওয়া",
      font: "baloo", headlineSize: 132, textColor: "#ffffff", accentColor: "#ffc53d", bgFrom: "#1b1030", bgTo: "#5a1230",
      outline: true, image: null, imageDim: 45, demo: true, createdAt: DEMO, updatedAt: DEMO,
    },
  ];

  return { ...emptyData(), channels, stories: [family, kids], characters, locations, symbols, thumbnails, queue };
}
