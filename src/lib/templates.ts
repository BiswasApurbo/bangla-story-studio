import type { Act, ActField, Story, TemplateId } from "./schema";
import { newId } from "./ids";

/** All wording here was written for this app. */

interface FieldDef {
  key: string;
  bn: string;
  en: string;
  kind?: ActField["kind"];
  hint?: string;
}
interface ActDef {
  key: string;
  bn: string;
  en: string;
  words: number;
  guidance: string;
  starter: string;
  fields?: FieldDef[];
}
export interface Template {
  id: TemplateId;
  nameBn: string;
  nameEn: string;
  description: string;
  minSeconds: number;
  maxSeconds: number;
  kind: "main" | "short";
  contentTag: "general" | "kids" | "toddler";
  acts: ActDef[];
}

export const TEMPLATES: Template[] = [
  {
    id: "family",
    nameBn: "পারিবারিক আবেগের গল্প",
    nameEn: "Emotional family story",
    description: "Eleven acts for a 12–18 minute story built around one object that returns at the end.",
    minSeconds: 720,
    maxSeconds: 1080,
    kind: "main",
    contentTag: "general",
    acts: [
      {
        key: "hook", bn: "শুরু: প্রতীক আর অপমান", en: "Hook: object + insult", words: 120,
        guidance: "Open in the middle of a gathering. Show one worn, ordinary object, and let someone use it to humiliate the family. End on a silence, not an answer.",
        starter: "ঘরভর্তি মানুষের সামনে জিনিসটা টেবিলে রাখতেই কেউ একজন হেসে উঠল।",
        fields: [
          { key: "symbol", bn: "প্রতীকী বস্তু", en: "Symbolic object", kind: "symbol" },
          { key: "insult", bn: "অপমানের সংলাপ", en: "Insult line", hint: "এক বাক্যে, শান্ত গলায় বলা কথা" },
          { key: "insulter", bn: "কে বলল", en: "Who says it" },
        ],
      },
      {
        key: "childhood", bn: "শৈশব", en: "Childhood", words: 180,
        guidance: "Go back in time. One happy routine, one thing the family lacks, and where the object came from.",
        starter: "তখন উঠোনের পেয়ারাগাছটা ছিল আমার চেয়েও ছোট।",
        fields: [
          { key: "routine", bn: "রোজকার সুখের মুহূর্ত", en: "Happy routine" },
          { key: "lack", bn: "যা ছিল না", en: "What was missing" },
        ],
      },
      {
        key: "exam", bn: "পরীক্ষার ফল", en: "Exam results", words: 160,
        guidance: "Give exact numbers for both children. A precise result hurts more than a vague one.",
        starter: "দোকানের ছোট্ট পর্দায় রোল নম্বরটা উঠতে তিন সেকেন্ড লাগল।",
        fields: [
          { key: "exam", bn: "কোন পরীক্ষা", en: "Which exam" },
          { key: "result", bn: "নায়কের ফল", en: "Hero's result", kind: "number", hint: "যেমন: জিপিএ ৩.৮৯" },
          { key: "rivalResult", bn: "আত্মীয়ের সন্তানের ফল", en: "Relative's child's result", kind: "number", hint: "যেমন: জিপিএ ৫.০০" },
        ],
      },
      {
        key: "comparison", bn: "আত্মীয়দের তুলনা", en: "Relatives compare", words: 160,
        guidance: "Sweets arrive for the other child. The comparison is spoken politely and lands harder for it.",
        starter: "মিষ্টির প্যাকেটটা আমাদের জন্য ছিল না, শুধু দেখানোর জন্য আনা হয়েছিল।",
        fields: [
          { key: "line", bn: "তুলনার সংলাপ", en: "Comparison line" },
          { key: "relative", bn: "কোন আত্মীয়", en: "Which relative" },
        ],
      },
      {
        key: "sacrifice", bn: "মা-বাবার ত্যাগ", en: "Parents' sacrifice", words: 200,
        guidance: "Something is sold or given up in secret. Name the thing and the exact amount. The hero finds out by accident.",
        starter: "সেদিন রাতে গোয়ালঘরটা অস্বাভাবিক চুপচাপ ছিল।",
        fields: [
          { key: "given", bn: "কী ত্যাগ করলেন", en: "What was given up" },
          { key: "amount", bn: "টাকার অঙ্ক", en: "Exact amount", kind: "number", hint: "যেমন: ৪২,০০০ টাকা" },
        ],
      },
      {
        key: "failure", bn: "ব্যর্থতার বছরগুলো", en: "Failure years", words: 220,
        guidance: "Three failures, each smaller in volume and heavier in weight. Say how many years pass. Let the object appear once.",
        starter: "প্রথমবার না হওয়ার পর সবাই সান্ত্বনা দিয়েছিল। তৃতীয়বার কেউ জিজ্ঞেসও করেনি।",
        fields: [
          { key: "years", bn: "কত বছর", en: "How many years", kind: "number" },
          { key: "lowest", bn: "সবচেয়ে খারাপ মুহূর্ত", en: "Lowest moment" },
        ],
      },
      {
        key: "turning", bn: "মোড় ঘোরা", en: "Turning point", words: 180,
        guidance: "A small, earned event, never a lottery. The hero uses a skill planted in childhood.",
        starter: "সুযোগটা দরজায় কড়া নাড়েনি, একটা নষ্ট যন্ত্র হয়ে এসেছিল।",
        fields: [
          { key: "event", bn: "কী ঘটল", en: "What happens" },
          { key: "skill", bn: "শৈশবের কোন দক্ষতা", en: "Skill from childhood" },
        ],
      },
      {
        key: "success", bn: "সাফল্য", en: "Success", words: 180,
        guidance: "Show success through one concrete number and one act of care for the parents.",
        starter: "প্রথম যে কাজটা করলাম, সেটা নিজের জন্য ছিল না।",
        fields: [
          { key: "proof", bn: "সাফল্যের প্রমাণ (সংখ্যা)", en: "Proof, with a number", kind: "number" },
          { key: "gift", bn: "মা-বাবার জন্য কী করল", en: "What they do for the parents" },
        ],
      },
      {
        key: "ask", bn: "আত্মীয়দের ফেরা, বড় চাওয়া", en: "Relatives return with a big ask", words: 220,
        guidance: "The same people, the same room, a different tone. The ask is large and exact.",
        starter: "এত বছর পর তাঁরা এলেন, হাতে মিষ্টি, মুখে আমার ডাকনাম।",
        fields: [
          { key: "want", bn: "কী চাইলেন", en: "What they ask for" },
          { key: "amount", bn: "কত টাকা", en: "How much", kind: "number", hint: "যেমন: ৮ লাখ টাকা" },
        ],
      },
      {
        key: "payoff", bn: "প্রতীকের জবাব", en: "Symbolic payoff", words: 160,
        guidance: "Bring the hook's object back to the same table. The object answers the insult, so the hero does not have to.",
        starter: "আমি কিছু বললাম না। শুধু আলমারি থেকে পুরোনো জিনিসটা এনে টেবিলে রাখলাম।",
        fields: [
          { key: "symbol", bn: "ফিরে আসা বস্তু", en: "Returning object", kind: "symbol" },
          { key: "action", bn: "বস্তুটা দিয়ে কী করল", en: "What is done with it" },
        ],
      },
      {
        key: "reconcile", bn: "মিলন ও শিক্ষা", en: "Reconciliation + moral", words: 170,
        guidance: "Help with dignity and a boundary. Close on one line a viewer could repeat to their own family.",
        starter: "ক্ষমা মানে ভুলে যাওয়া নয়, আবার একই টেবিলে বসতে পারা।",
        fields: [
          { key: "decision", bn: "নায়কের সিদ্ধান্ত", en: "Hero's decision" },
          { key: "lastImage", bn: "শেষ দৃশ্য", en: "Last image" },
        ],
      },
    ],
  },
  {
    id: "kids",
    nameBn: "গোনা আর রঙের পর্ব",
    nameEn: "Kids counting & colours",
    description: "A gentle 2–5 minute episode: one friend, five things to count, one colour to find.",
    minSeconds: 120,
    maxSeconds: 300,
    kind: "main",
    contentTag: "toddler",
    acts: [
      {
        key: "hello", bn: "হ্যালো বন্ধু", en: "Hello", words: 45,
        guidance: "The friend greets the child, says today's colour, and shows an empty basket.",
        starter: "হ্যালো বন্ধু! আজ আমার ঝুড়িটা একদম খালি। তুমি কি আমার সঙ্গে ভরবে?",
        fields: [{ key: "colour", bn: "আজকের রঙ", en: "Today's colour", hint: "যেমন: হলুদ" }, { key: "object", bn: "কী গুনব", en: "What we count" }],
      },
      {
        key: "count3", bn: "এক, দুই, তিন", en: "Count 1 to 3", words: 70,
        guidance: "One thing at a time. Say the number, pause, say it again.",
        starter: "এই তো একটা! বলো তো, এক।",
      },
      {
        key: "count5", bn: "চার, পাঁচ", en: "Count 4 to 5", words: 55,
        guidance: "The fourth hides, the fifth surprises. Leave room for the child to answer.",
        starter: "আরেকটা কোথায় লুকাল? ঐ যে, পাতার নিচে!",
      },
      {
        key: "colour", bn: "রঙ খুঁজি", en: "Find the colour", words: 70,
        guidance: "Three things on screen, only one in today's colour. Praise the try, not only the right answer.",
        starter: "এই তিনটার মধ্যে কোনটা আমাদের রঙের?",
        fields: [{ key: "others", bn: "অন্য দুটি রঙ", en: "Two other colours" }],
      },
      {
        key: "again", bn: "আবার একসঙ্গে", en: "All together", words: 50,
        guidance: "Count one to five again with a simple rhythm of your own.",
        starter: "চলো, এবার হাততালি দিয়ে সব কটা গুনি!",
      },
      {
        key: "bye", bn: "টা টা", en: "Goodbye", words: 30,
        guidance: "The basket is full. Share it with someone, then wave.",
        starter: "ঝুড়ি ভরে গেছে! এবার সবাই মিলে ভাগ করে নিই।",
      },
    ],
  },
  {
    id: "wordplay",
    nameBn: "শব্দের খেলা",
    nameEn: "Wordplay Short",
    description: "Under 60 seconds: one Bangla word, two meanings, one misunderstanding.",
    minSeconds: 20,
    maxSeconds: 60,
    kind: "short",
    contentTag: "general",
    acts: [
      {
        key: "hook", bn: "প্রশ্ন", en: "Question", words: 14,
        guidance: "Ask the question in the first two seconds.",
        starter: "একটা শব্দ, দুটো মানে। ধরতে পারবে?",
        fields: [{ key: "word", bn: "শব্দ", en: "The word", hint: "যেমন: পাতা" }],
      },
      {
        key: "first", bn: "প্রথম মানে", en: "First meaning", words: 22,
        guidance: "Show the common meaning in a tiny scene.",
        starter: "দাদু বললেন, একটা পাতা নিয়ে আয়।",
        fields: [{ key: "meaningA", bn: "প্রথম মানে", en: "Meaning one" }],
      },
      {
        key: "twist", bn: "ভুল বোঝা", en: "Mix-up", words: 28,
        guidance: "Someone acts on the wrong meaning. Keep it visual.",
        starter: "নাতি ছুটে গিয়ে গাছ থেকে আস্ত একটা কলাপাতা টেনে আনল!",
        fields: [{ key: "meaningB", bn: "দ্বিতীয় মানে", en: "Meaning two" }],
      },
      {
        key: "answer", bn: "উত্তর", en: "Reveal", words: 20,
        guidance: "Say both meanings in one line, then invite a word from the viewer.",
        starter: "দাদু চেয়েছিলেন খাতার পাতা! তোমার জানা এমন আরেকটা শব্দ লেখো।",
      },
    ],
  },
  {
    id: "agro",
    nameBn: "কৃষি কথা",
    nameEn: "Agro explainer Short",
    description: "30–90 seconds: one field problem, its cause, and steps a grower can try.",
    minSeconds: 30,
    maxSeconds: 90,
    kind: "short",
    contentTag: "general",
    acts: [
      {
        key: "problem", bn: "সমস্যা", en: "Problem", words: 22,
        guidance: "Show the damaged leaf or fruit close up, straight away.",
        starter: "পাতার কিনারা এভাবে পুড়ে যাচ্ছে? আগে এই ভিডিওটা দেখুন।",
        fields: [{ key: "crop", bn: "ফসল", en: "Crop" }, { key: "sign", bn: "লক্ষণ", en: "Visible sign" }],
      },
      {
        key: "cause", bn: "কারণ", en: "Cause", words: 30,
        guidance: "One cause, one everyday comparison. Say so if there can be other causes.",
        starter: "গাছেরও তেষ্টা পায়, আবার বেশি পানিতে দমও আটকে যায়।",
        fields: [{ key: "source", bn: "তথ্যের উৎস", en: "Source checked", hint: "কৃষি কর্মকর্তা, বই বা সরকারি ওয়েবসাইট" }],
      },
      {
        key: "steps", bn: "করণীয়", en: "What to do", words: 50,
        guidance: "Two or three steps in order. Give amounts only from a source you checked.",
        starter: "প্রথমে গোড়ার মাটি আঙুল দিয়ে দেখুন।",
        fields: [{ key: "amount", bn: "পরিমাণ বা সময়", en: "Amount or timing", kind: "number" }],
      },
      {
        key: "close", bn: "শেষ কথা", en: "Close", words: 20,
        guidance: "Repeat the one thing to remember and point to local advice.",
        starter: "সন্দেহ থাকলে কাছের কৃষি অফিসে একটা পাতা নিয়ে যান।",
      },
    ],
  },
  {
    id: "folklore",
    nameBn: "লোককথার ছোট পর্ব",
    nameEn: "Folklore micro-episode",
    description: "1–3 minutes in the voice of a village storyteller, with a rule, a breach and a price.",
    minSeconds: 60,
    maxSeconds: 180,
    kind: "main",
    contentTag: "general",
    acts: [
      {
        key: "place", bn: "জায়গা ও নিয়ম", en: "Place and rule", words: 50,
        guidance: "Name a place and the one rule everyone there follows. Invent your own; do not retell a published tale.",
        starter: "নদীর যেখানে তিনটা বাঁক, সেখানে সন্ধ্যার পর কেউ নাম ধরে ডাকে না।",
        fields: [{ key: "rule", bn: "নিয়ম", en: "The rule" }],
      },
      {
        key: "breach", bn: "নিয়ম ভাঙা", en: "The breach", words: 60,
        guidance: "Someone breaks the rule for a good reason.",
        starter: "কিন্তু সেদিন মাঝির ছেলেটার আর উপায় ছিল না।",
        fields: [{ key: "reason", bn: "কেন ভাঙল", en: "Why" }],
      },
      {
        key: "price", bn: "মূল্য", en: "The price", words: 70,
        guidance: "The world answers. Strange, not gory.",
        starter: "নদী উত্তর দিল, ঠিক তার নিজের গলায়।",
        fields: [{ key: "price", bn: "কী হারাল", en: "What is lost" }],
      },
      {
        key: "wisdom", bn: "আজও লোকে বলে", en: "They still say", words: 40,
        guidance: "End with what villagers still do today because of it.",
        starter: "আজও ঐ বাঁকে নৌকা এলে মাঝিরা বৈঠা একবার থামায়।",
        fields: [{ key: "custom", bn: "আজকের রীতি", en: "Custom today" }],
      },
    ],
  },
  {
    id: "blank",
    nameBn: "খালি পাতা",
    nameEn: "Blank story",
    description: "Three open acts to shape yourself.",
    minSeconds: 0,
    maxSeconds: 0,
    kind: "main",
    contentTag: "general",
    acts: [
      { key: "start", bn: "শুরু", en: "Beginning", words: 100, guidance: "Who wants what?", starter: "" },
      { key: "middle", bn: "মাঝখান", en: "Middle", words: 150, guidance: "What stands in the way?", starter: "" },
      { key: "end", bn: "শেষ", en: "End", words: 100, guidance: "What has changed?", starter: "" },
    ],
  },
];

export function getTemplate(id: TemplateId): Template {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[TEMPLATES.length - 1];
}

export function actsFromTemplate(t: Template): Act[] {
  return t.acts.map((a) => ({
    id: newId("act"),
    key: a.key,
    titleBn: a.bn,
    titleEn: a.en,
    guidance: a.guidance,
    starter: a.starter,
    targetWords: a.words,
    fields: (a.fields ?? []).map((f) => ({
      key: f.key,
      labelBn: f.bn,
      labelEn: f.en,
      kind: f.kind ?? "text",
      placeholder: f.hint ?? "",
      value: "",
    })),
    symbolIds: [],
    content: "",
  }));
}

export function blankAct(): Act {
  return {
    id: newId("act"), key: "custom", titleBn: "নতুন অঙ্ক", titleEn: "New act", guidance: "",
    starter: "", targetWords: 100, fields: [], symbolIds: [], content: "",
  };
}

export function createStory(opts: {
  templateId: TemplateId;
  title: string;
  channelId: string | null;
  now: Date;
}): Story {
  const t = getTemplate(opts.templateId);
  const at = opts.now.toISOString();
  return {
    id: newId("story"),
    channelId: opts.channelId,
    title: opts.title,
    templateId: t.id,
    stage: "idea",
    logline: "",
    moral: "",
    notes: "",
    minSeconds: t.minSeconds,
    maxSeconds: t.maxSeconds,
    wpmOverride: null,
    acts: actsFromTemplate(t),
    scenes: [],
    demo: false,
    createdAt: at,
    updatedAt: at,
  };
}

/** A fresh copy with new ids, so editing one never touches the other. */
export function duplicateStory(story: Story, now: Date): Story {
  const actIds = new Map(story.acts.map((a) => [a.id, newId("act")]));
  const at = now.toISOString();
  return {
    ...structuredClone(story),
    id: newId("story"),
    title: `${story.title} (copy)`,
    stage: "idea",
    demo: false,
    acts: story.acts.map((a) => ({ ...structuredClone(a), id: actIds.get(a.id) as string })),
    scenes: story.scenes.map((s) => ({
      ...structuredClone(s),
      id: newId("scene"),
      actId: s.actId ? (actIds.get(s.actId) ?? null) : null,
      lines: s.lines.map((l) => ({ ...l, id: newId("line") })),
      status: "todo" as const,
    })),
    createdAt: at,
    updatedAt: at,
  };
}
