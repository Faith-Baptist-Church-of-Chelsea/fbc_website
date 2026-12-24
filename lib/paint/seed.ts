// The starting room list for the church-wide repaint (set up Dec 2026).
// Loaded into the database once, the first time the page runs against an
// empty rooms table; after that the admin page is the source of truth and
// this file is only history.
import type { Priority } from "@/lib/paint/types";

export type SeedRoom = { name: string; priority: Priority; estHours: number; targetWeek: string };

const week = (targetWeek: string, rooms: [string, Priority, number][]): SeedRoom[] =>
  rooms.map(([name, priority, estHours]) => ({ name, priority, estHours, targetWeek }));

export const SEED_ROOMS: SeedRoom[] = [
  ...week("2027-01-11", [["Mariah's office", "top", 10]]),
  ...week("2027-01-18", [["Main stairwell", "top", 30], ["Kitchen stairwell", "top", 20]]),
  ...week("2027-02-08", [["Office Hall", "top", 20]]),
  ...week("2027-02-15", [["Main foyer", "top", 50]]),
  ...week("2027-03-08", [["Front entry and closet", "top", 16], ["Sound booth", "top", 8]]),
  ...week("2027-03-15", [["Old foyer", "top", 35], ["Baptistry", "top", 8]]),
  ...week("2027-04-05", [["Old entry and coat closets", "top", 18]]),
  ...week("2027-04-12", [["Auditorium, first half", "top", 50]]),
  ...week("2027-05-03", [["Missions room", "top", 20]]),
  ...week("2027-05-10", [["Auditorium, second half", "top", 50]]),
  ...week("2027-05-31", [
    ["Upstairs men's bathroom", "top", 8],
    ["Upstairs women's bathroom", "top", 8],
    ["Upstairs family bathroom", "top", 6],
  ]),
  ...week("2027-06-14", [
    ["New men's bathroom", "top", 10],
    ["New women's bathroom", "top", 10],
    ["New family bathroom", "top", 6],
  ]),
  ...week("2027-07-12", [["Junior church room", "medium", 26], ["5-7 classroom", "medium", 14]]),
  ...week("2027-08-09", [["TFM room", "medium", 24], ["Orchestra room", "medium", 16]]),
  ...week("2027-09-13", [
    ["Security office", "medium", 10],
    ["Backstage", "medium", 20],
    ["Backstage stairwell", "medium", 14],
  ]),
  ...week("2027-10-04", [["Conference room", "medium", 14]]),
  ...week("2027-10-11", [
    ["Fellowship hall stairwell", "medium", 18],
    ["3-4 classroom", "medium", 14],
    ["Kitchen", "medium", 18],
  ]),
  ...week("2027-11-01", [["TFM bathroom", "medium", 6], ["Mother's nursery", "medium", 12]]),
  ...week("2027-11-08", [
    ["Old TFM office", "medium", 10],
    ["Old women's bathroom", "medium", 10],
    ["Old men's bathroom", "medium", 10],
    ["5 baptistry changing rooms", "very_low", 20],
  ]),
  ...week("2027-12-13", [["Chair room", "very_low", 8], ["Flower room", "very_low", 5], ["Pantry", "very_low", 8]]),
  ...week("2028-01-24", [
    ["2 upstairs janitor closets", "very_low", 6],
    ["Office supply closet", "very_low", 4],
    ["Janitor closet", "very_low", 3],
    ["2 hallway closets by new bathrooms", "very_low", 6],
    ["TFM closet", "very_low", 4],
    ["Orchestra closet", "very_low", 4],
    ["Junior church closet", "very_low", 4],
  ]),
];
