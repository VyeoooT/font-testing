export type FontStatus = "uploaded" | "converting" | "ready" | "error";

export interface UploadedFont {
  id: string;
  file: File;
  url: string;
  status: FontStatus; // Changed from inline union to FontStatus type
  fontFamily: string;
  fontWeight: string;
  fontStyle: string;
  weightLabel: string;
  uniqueKey: string;
  convertedUrl?: string;
  convertedFormats?: {
    woff?: string;
    woff2?: string;
    ttf?: string;
    eot?: string;
    svg?: string;
  };
}

export interface FontInfo {
  family: string;
  weight: string;
  style: string;
  label: string;
}
