import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2 } from "lucide-react";

interface ConvertButtonProps {
  isConverting: boolean;
  uploadedFonts: any[];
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
      aria-disabled={isConverting || uploadedFonts.length === 0}
    >
      {isConverting ? (
        <>
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          Converting to WOFF, WOFF2, TTF, EOT, SVG...
        </>
      ) : (
        <>
          <CheckCircle2 className="w-12 h-12 mr-1" />
          Convert All Fonts
        </>
      )}
    </Button>
  );
}
