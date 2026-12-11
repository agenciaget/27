import type { FoodItem } from "@/lib/types";

export const SOURCE_LABEL: Record<FoodItem["source"], string> = {
  taco: "TACO",
  usda: "USDA",
  label: "Rótulo",
  user: "Manual",
};

export const PREP_LABEL: Record<string, string> = {
  raw: "cru",
  cooked: "cozido/preparado",
  prepared: "preparado",
  industrialized: "industrializado",
};
