import { describe, expect, it } from "vitest";
import {
  clip, compareKey, countSentences, countWords, formatTaka, graphemes, groupLakh, hasDigit,
  parseAmount, similarity, slugify, splitSentences, toBanglaDigits, visibleLength,
} from "@/lib/text";

describe("graphemes", () => {
  it("keeps conjuncts and vowel signs whole", () => {
    expect(graphemes("ক্ষমা")).toEqual(["ক্ষ", "মা"]);
    expect(graphemes("স্ত্রী")).toEqual(["স্ত্রী"]);
    expect(graphemes("উজ্জ্বল")).toEqual(["উ", "জ্জ্ব", "ল"]);
    expect(graphemes("র‍্যাব").join("")).toBe("র‍্যাব");
  });
  it("is lossless", () => {
    const s = "শক্তি, স্বাস্থ্য ও কৃচ্ছ্রসাধন! র‍্যাম 😀 abc";
    expect(graphemes(s).join("")).toBe(s);
  });
  it("counts and clips by letter", () => {
    expect(visibleLength("ক্ষ মা")).toBe(2);
    expect(clip("ক্ষমা মহৎ", 1)).toBe("ক্ষ…");
    expect(clip("ক্ষমা", 9)).toBe("ক্ষমা");
  });
});

describe("words and sentences", () => {
  it("does not count punctuation as words", () => {
    expect(countWords("আমি ভাত খাই ।")).toBe(3);
    expect(countWords(" — । \n")).toBe(0);
    expect(countWords("জিপিএ ৩.৮৯ পেয়েছি")).toBe(3);
  });
  it("splits losslessly and leaves decimals alone", () => {
    const s = "সে পেল ৩.৮৯। “কেন?” জিজ্ঞেস করল সে!\nতারপর চুপ";
    const parts = splitSentences(s);
    expect(parts.join("")).toBe(s);
    expect(parts[0]).toBe("সে পেল ৩.৮৯। ");
    expect(parts[1]).toBe("“কেন?” ");
    expect(countSentences(s)).toBe(4);
  });
});

describe("compareKey and similarity", () => {
  it("treats both encodings of য় and ো as the same letter", () => {
    expect(compareKey("সময়")).toBe(compareKey("সময\u09BC"));
    expect(compareKey("ভালো")).toBe(compareKey("ভাল\u09C7\u09BE"));
  });
  it("ignores punctuation, joiners, case and digit script", () => {
    expect(compareKey("  পর্ব-৫: Hello! ")).toBe("পর্ব 5 hello");
    expect(compareKey("র‍্যাম")).toBe(compareKey("র্যাম"));
  });
  it("scores near titles high and different ones low", () => {
    expect(similarity("বাবার হাতের বৃত্ত", "বাবার হাতের বৃত্ত!")).toBe(1);
    expect(similarity("বাবার হাতের বৃত্ত", "বাবার হাতে বৃত্ত")).toBeGreaterThan(0.82);
    expect(similarity("বাবার হাতের বৃত্ত", "টমেটোর পাতা")).toBeLessThan(0.3);
    expect(similarity("", "")).toBe(0);
  });
});

describe("numbers", () => {
  it("groups in lakh and crore", () => {
    expect(groupLakh(500)).toBe("500");
    expect(groupLakh(800000)).toBe("8,00,000");
    expect(groupLakh(12345678)).toBe("1,23,45,678");
  });
  it("reads amounts in either script", () => {
    expect(parseAmount("৮ লাখ টাকা")).toBe(800000);
    expect(parseAmount("৫,০০,০০০")).toBe(500000);
    expect(parseAmount("১.৫ কোটি")).toBe(15000000);
    expect(parseAmount("42 হাজার")).toBe(42000);
    expect(parseAmount("অনেক টাকা")).toBeNull();
  });
  it("formats taka without touching text that has no number", () => {
    expect(formatTaka("৮ লাখ")).toBe("৳৮,০০,০০০");
    expect(formatTaka("৳৮,০০,০০০")).toBe("৳৮,০০,০০০");
    expect(formatTaka("কিছুই না")).toBe("কিছুই না");
  });
  it("detects digits", () => {
    expect(hasDigit("জিপিএ ৫")).toBe(true);
    expect(hasDigit("পাঁচ")).toBe(false);
    expect(toBanglaDigits(2026)).toBe("২০২৬");
  });
});

it("slugify keeps Bangla and removes path characters", () => {
  expect(slugify("এক বাক্স/বৃত্ত?", "x")).toBe("এক-বাক্স-বৃত্ত");
  expect(slugify("///", "story")).toBe("story");
});
