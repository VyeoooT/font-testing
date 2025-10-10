"use client";

import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2 } from "lucide-react";
import type { UploadedFont } from "@/types/font";

interface ConvertButtonProps {
  isConverting: boolean;
  uploadedFonts: UploadedFont[];
  onConvert: () => void;
  className?: string;
}

export function ConvertButton({
  isConverting,
  uploadedFonts,
  onConvert,
  className = "",
}: ConvertButtonProps) {
  return (
    <Button
      className={`w-full ${className}`}
      size="lg"
      onClick={onConvert}
      disabled={isConverting || uploadedFonts.length === 0}
    >
      {isConverting ? (
        <>
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          Converting to WOFF, WOFF2, TTF, EOT, SVG...
        </>
      ) : (
        <>
          <CheckCircle2 className="w-4 h-4 mr-2" />
          Convert All Fonts
        </>
      )}
    </Button>
  );
}
