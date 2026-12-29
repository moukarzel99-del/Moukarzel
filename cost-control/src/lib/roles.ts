import type { Database } from "@/utils/supabase/database.types";

export type Role = Database["public"]["Enums"]["app_role"];

export const ROLES: { value: Role; name: string; can: string }[] = [
  { value: "PM", name: "Project manager", can: "Sees and changes everything, and approves variations and payments." },
  { value: "QS", name: "Quantity surveyor", can: "Prepares the costs, BOQ, variations and payment certificates." },
  { value: "Engineer", name: "Engineer", can: "Reads the BOQ, imports quantities and asks for variations." },
];

export const isRole = (value: unknown): value is Role => ROLES.some((role) => role.value === value);
