import { z } from "zod";

/**
 * Single source of truth for everything the app stores.
 *
 * Every field has a `.catch()` fallback so that an old, hand-edited or partly
 * damaged backup still opens. Only a record with no usable `id` is dropped.
 * Strings are kept exactly as typed: no Unicode normalisation happens here,
 * because Bangla letters such as য় and ো have more than one valid encoding and
 * rewriting them would silently change the creator's text.
 */

export const SCHEMA_VERSION = 1;

const text = z.string().catch("");
const flag = z.boolean().catch(false);
const idRef = z.string().min(1).nullable().catch(null);
const idList = z.array(z.string().min(1)).catch([]);
const isoOrNull = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)))
  .nullable()
  .catch(null);
const iso = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)))
  .catch("2000-01-01T00:00:00.000Z");
const dateKeyRe = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const dateKeyOrNull = z.string().regex(dateKeyRe).nullable().catch(null);
const hex = (fallback: string) =>
  z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .catch(fallback);
const palette = z
  .array(z.string())
  .catch([])
  .transform((list) => list.filter((c) => /^#[0-9a-fA-F]{6}$/.test(c)));
const int = (min: number, max: number, fallback: number) =>
  z
    .number()
    .finite()
    .catch(fallback)
    .transform((n) => Math.min(max, Math.max(min, Math.round(n))));

/** Drops only the records that cannot be read, instead of the whole list. */
function listOf<T extends z.ZodType>(item: T) {
  return z
    .array(z.unknown())
    .catch([])
    .transform((list) => {
      const seen = new Set<string>();
      const out: z.output<T>[] = [];
      for (const raw of list) {
        const parsed = item.safeParse(raw);
        if (!parsed.success) continue;
        const id = (parsed.data as { id?: string }).id;
        if (id !== undefined) {
          if (seen.has(id)) continue;
          seen.add(id);
        }
        out.push(parsed.data);
      }
      return out;
    });
}

const id = z.string().min(1);

export const CHANNEL_TYPES = ["kids", "story", "other"] as const;
export const channelSchema = z.object({
  id,
  name: text,
  handle: text,
  tiktokHandle: text,
  type: z.enum(CHANNEL_TYPES).catch("other"),
  madeForKidsDefault: flag,
  dailyCap: int(0, 100, 3),
  dailyGoal: int(0, 100, 1),
  cooldownMinutes: int(0, 1440, 0),
  /** Set when the platform itself refuses more uploads. */
  limitedUntil: isoOrNull,
  crossPost: z.boolean().catch(true),
  /** Fixed chart/identity slot (0-7), so a channel never changes colour. */
  colorSlot: int(0, 7, 0),
  notes: text,
  demo: flag,
  createdAt: iso,
});
export type Channel = z.output<typeof channelSchema>;
export type ChannelType = Channel["type"];

export const FIELD_KINDS = ["text", "number", "symbol"] as const;
const actFieldSchema = z.object({
  key: z.string().min(1),
  labelBn: text,
  labelEn: text,
  /** `number` must contain a digit (Bangla or Latin); `symbol` holds a symbol id. */
  kind: z.enum(FIELD_KINDS).catch("text"),
  placeholder: text,
  value: text,
});
export type ActField = z.output<typeof actFieldSchema>;

const actSchema = z.object({
  id,
  key: text,
  titleBn: text,
  titleEn: text,
  guidance: text,
  starter: text,
  targetWords: int(0, 5000, 100),
  fields: z.array(actFieldSchema).catch([]),
  symbolIds: idList,
  content: text,
});
export type Act = z.output<typeof actSchema>;

export const LINE_KINDS = ["narration", "dialogue"] as const;
const lineSchema = z.object({
  id,
  kind: z.enum(LINE_KINDS).catch("narration"),
  speakerId: idRef,
  /** Used when the speaker is not (yet) in the character library. */
  speakerName: text,
  text,
});
export type SceneLine = z.output<typeof lineSchema>;

export const SCENE_STATUSES = ["todo", "rendered", "uploaded"] as const;
const sceneSchema = z.object({
  id,
  actId: idRef,
  title: text,
  /** Seconds. null = estimate from the lines. */
  durationOverride: z.number().finite().min(0).max(7200).nullable().catch(null),
  visual: text,
  lines: listOf(lineSchema),
  characterIds: idList,
  locationId: idRef,
  symbolIds: idList,
  status: z.enum(SCENE_STATUSES).catch("todo"),
});
export type Scene = z.output<typeof sceneSchema>;
export type SceneStatus = Scene["status"];

export const STORY_STAGES = ["idea", "beats", "scenes", "production", "ready", "published"] as const;
export const TEMPLATE_IDS = ["family", "kids", "wordplay", "agro", "folklore", "blank"] as const;
export const storySchema = z.object({
  id,
  channelId: idRef,
  title: text,
  templateId: z.enum(TEMPLATE_IDS).catch("blank"),
  stage: z.enum(STORY_STAGES).catch("idea"),
  logline: text,
  moral: text,
  notes: text,
  minSeconds: int(0, 14400, 0),
  maxSeconds: int(0, 14400, 0),
  /** null = use the speed from Settings. */
  wpmOverride: z.number().finite().min(40).max(400).nullable().catch(null),
  acts: listOf(actSchema),
  scenes: listOf(sceneSchema),
  demo: flag,
  createdAt: iso,
  updatedAt: iso,
});
export type Story = z.output<typeof storySchema>;
export type StoryStage = Story["stage"];
export type TemplateId = Story["templateId"];

export const characterSchema = z.object({
  id,
  name: text,
  role: text,
  age: text,
  designNotes: text,
  voiceNotes: text,
  palette,
  doNotReuse: flag,
  doNotReuseReason: text,
  demo: flag,
  createdAt: iso,
});
export type Character = z.output<typeof characterSchema>;

export const locationSchema = z.object({
  id,
  name: text,
  description: text,
  mood: text,
  palette,
  doNotReuse: flag,
  doNotReuseReason: text,
  demo: flag,
  createdAt: iso,
});
export type Location = z.output<typeof locationSchema>;

export const symbolSchema = z.object({
  id,
  name: text,
  meaning: text,
  designNotes: text,
  doNotReuse: flag,
  doNotReuseReason: text,
  demo: flag,
  createdAt: iso,
});
export type SymbolicObject = z.output<typeof symbolSchema>;

export const THUMB_FORMATS = ["16:9", "9:16"] as const;
export const THUMB_FONTS = ["baloo", "hind", "noto", "tiro"] as const;
export const THUMB_LAYOUTS = ["split", "stack", "headline"] as const;
export const thumbnailSchema = z.object({
  id,
  storyId: idRef,
  name: text,
  format: z.enum(THUMB_FORMATS).catch("16:9"),
  layout: z.enum(THUMB_LAYOUTS).catch("split"),
  headline: text,
  amountA: text,
  amountALabel: text,
  amountB: text,
  amountBLabel: text,
  font: z.enum(THUMB_FONTS).catch("baloo"),
  /** Headline size on the 1280-wide (or 1080-wide vertical) canvas. */
  headlineSize: int(48, 260, 132),
  textColor: hex("#ffffff"),
  accentColor: hex("#ffc53d"),
  bgFrom: hex("#1b1030"),
  bgTo: hex("#5a1230"),
  outline: z.boolean().catch(true),
  /** Downscaled JPEG/PNG/WebP data URL, or null. */
  image: z
    .string()
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/)
    .nullable()
    .catch(null),
  /** 0-90 % darkening over the image so the text stays readable. */
  imageDim: int(0, 90, 45),
  demo: flag,
  createdAt: iso,
  updatedAt: iso,
});
export type ThumbnailDesign = z.output<typeof thumbnailSchema>;

export const VIDEO_KINDS = ["main", "short"] as const;
export const QUEUE_STATUSES = ["queued", "uploaded", "live"] as const;
export const CONTENT_TAGS = ["general", "kids", "toddler"] as const;
export const queueItemSchema = z.object({
  id,
  channelId: id,
  storyId: idRef,
  title: text,
  kind: z.enum(VIDEO_KINDS).catch("short"),
  madeForKids: flag,
  contentTag: z.enum(CONTENT_TAGS).catch("general"),
  /** queued -> uploaded (on YouTube, not public yet) -> live (public). */
  status: z.enum(QUEUE_STATUSES).catch("queued"),
  scheduledDate: dateKeyOrNull,
  uploadedAt: isoOrNull,
  liveAt: isoOrNull,
  /** Only http(s) links are kept, so an imported file cannot smuggle a script URL. */
  url: z
    .string()
    .regex(/^(https?:\/\/\S+)?$/i)
    .catch(""),
  notes: text,
  demo: flag,
  createdAt: iso,
});
export type QueueItem = z.output<typeof queueItemSchema>;
export type ContentTag = QueueItem["contentTag"];
export type VideoKind = QueueItem["kind"];

export const crossPostSchema = z.object({
  id,
  queueItemId: id,
  status: z.enum(["pending", "posted"]).catch("pending"),
  priorityFresh: flag,
  /** `include` overrides the duplicate rule; toddler content is never overridable. */
  override: z.enum(["auto", "include", "exclude"]).catch("auto"),
  excludeReason: text,
  caption: text,
  hashtags: z.array(z.string()).catch([]),
  /** Keys of completed pre-post checks. */
  checks: z.array(z.string()).catch([]),
  postedAt: isoOrNull,
});
export type CrossPost = z.output<typeof crossPostSchema>;

export const PLATFORMS = ["youtube", "tiktok"] as const;
export const analyticsSchema = z.object({
  id,
  queueItemId: id,
  platform: z.enum(PLATFORMS).catch("youtube"),
  date: z.string().regex(dateKeyRe),
  /** Views and subscribers gained on that day, typed in by the user. */
  views: int(0, 1_000_000_000, 0),
  subs: int(-10_000_000, 10_000_000, 0),
  note: text,
});
export type AnalyticsEntry = z.output<typeof analyticsSchema>;
export type Platform = AnalyticsEntry["platform"];

export const DEFAULT_SETTINGS = {
  wpm: 130,
  sentencePause: 0.4,
  defaultCap: 3,
  defaultCooldown: 0,
  riskDays: 3,
  freshHours: 48,
  captionLimit: 2200,
  defaultHashtags: ["#বাংলাগল্প", "#banglastory", "#animation"],
  backupReminderDays: 7,
  lastExportAt: null as string | null,
};
const settingsSchema = z
  .object({
    /** Bangla narration speed, words per minute. */
    wpm: int(40, 400, DEFAULT_SETTINGS.wpm),
    /** Seconds of breath after each sentence. */
    sentencePause: z.number().finite().min(0).max(5).catch(DEFAULT_SETTINGS.sentencePause),
    defaultCap: int(0, 100, DEFAULT_SETTINGS.defaultCap),
    defaultCooldown: int(0, 1440, DEFAULT_SETTINGS.defaultCooldown),
    riskDays: int(1, 60, DEFAULT_SETTINGS.riskDays),
    freshHours: int(1, 720, DEFAULT_SETTINGS.freshHours),
    captionLimit: int(50, 10000, DEFAULT_SETTINGS.captionLimit),
    defaultHashtags: z.array(z.string()).catch(DEFAULT_SETTINGS.defaultHashtags),
    backupReminderDays: int(1, 90, DEFAULT_SETTINGS.backupReminderDays),
    lastExportAt: isoOrNull,
  })
  .catch(DEFAULT_SETTINGS);
export type Settings = z.output<typeof settingsSchema>;

export const appDataSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION).catch(SCHEMA_VERSION),
  channels: listOf(channelSchema),
  stories: listOf(storySchema),
  characters: listOf(characterSchema),
  locations: listOf(locationSchema),
  symbols: listOf(symbolSchema),
  thumbnails: listOf(thumbnailSchema),
  queue: listOf(queueItemSchema),
  crossPosts: listOf(crossPostSchema),
  analytics: listOf(analyticsSchema),
  settings: settingsSchema,
});
export type AppData = z.output<typeof appDataSchema>;

export const COLLECTIONS = [
  "channels",
  "stories",
  "characters",
  "locations",
  "symbols",
  "thumbnails",
  "queue",
  "crossPosts",
  "analytics",
] as const;
export type CollectionKey = (typeof COLLECTIONS)[number];

export function emptyData(): AppData {
  return {
    schemaVersion: SCHEMA_VERSION,
    channels: [],
    stories: [],
    characters: [],
    locations: [],
    symbols: [],
    thumbnails: [],
    queue: [],
    crossPosts: [],
    analytics: [],
    settings: { ...DEFAULT_SETTINGS, defaultHashtags: [...DEFAULT_SETTINGS.defaultHashtags] },
  };
}
