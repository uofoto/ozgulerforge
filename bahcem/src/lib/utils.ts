import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Özel yazı boyutları tanıtılmazsa tailwind-merge bunları renk sanıp yazı rengini siler.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ["display-lg", "display-lg-mobile", "headline-lg", "headline-md", "headline-sm", "title-lg", "title-md", "body-lg", "body-md", "label-lg", "label-md", "label-sm", "mono-md", "mono-sm"] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
