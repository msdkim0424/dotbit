// The four buddies: their names, their colours, and their shapes on a 13 by 11 pegboard.
import type { SpeciesKey } from "../lib/types.ts";

/*
  In a grid:
    1 = body, in the buddy's colour
    2 = eye
    3 = mouth (white for a moment while it talks)
    4 = cheeks, antenna, spikes, muzzle: a lighter tint
    5 = glint in the eye
*/
export const SPRITE_COLS = 13;
export const SPRITE_ROWS = 11;

export const SPECIES_META: Record<SpeciesKey, { label: string; color: string; glow: string; grid: string[] }> = {
  pip: {
    label: "Pip",
    color: "#2AD69B",
    glow: "#B4F7DC",
    grid: [
      "......4......",
      "......1......",
      "...1111111...",
      "..111111111..",
      ".11521115211.",
      ".11221112211.",
      ".11111111111.",
      ".14131113141.",
      ".11113331111.",
      "..111111111..",
      "..11.....11..",
    ],
  },
  mochi: {
    label: "Mochi",
    color: "#FF7A6B",
    glow: "#FFD0C9",
    grid: [
      ".1.........1.",
      ".11.......11.",
      ".11111111111.",
      ".11111111111.",
      ".11521115211.",
      ".11221112211.",
      ".11111411111.",
      ".14113131141.",
      "..111111111..",
      "..111111111..",
      "..11.....11..",
    ],
  },
  bibo: {
    label: "Bibo",
    color: "#5AA2FF",
    glow: "#C6DDFF",
    grid: [
      "....4.4.4....",
      "...1111111...",
      "..111111111..",
      ".11521115211.",
      ".11221112211.",
      ".11111111111.",
      ".11311111311.",
      "..113333311.4",
      "..11111111111",
      "..111111111..",
      "..11.....11..",
    ],
  },
  lumi: {
    label: "Lumi",
    color: "#FFC533",
    glow: "#FFEDB3",
    grid: [
      ".1.........1.",
      ".11.......11.",
      ".111.....111.",
      ".11111111111.",
      ".11521115211.",
      ".11221112211.",
      "..111444111..",
      "..114434411..",
      "...1144411...",
      "....11111....",
      "...11...11...",
    ],
  },
};
