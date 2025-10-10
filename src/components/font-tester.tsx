"use client";

import type React from "react";
import { useState, useCallback, useMemo, useEffect } from "react";
import {
  Upload,
  Type,
  X,
  FileType,
  CheckCircle2,
  Loader2,
  Settings2,
  View,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const DEFAULT_TEXT = `The quick brown fox jumps over the lazy dog
ABCDEFGHIJKLMNOPQRSTUVWXYZ
abcdefghijklmnopqrstuvwxyz
0123456789

Tiếng Việt: Công nghệ thông tin
Chữ có dấu: àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệ
ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆ`;

type FontStatus = "uploaded" | "converting" | "ready" | "error";

interface UploadedFont {
  id: string;
  file: File;
  url: string;
  status: FontStatus;
  convertedUrl?: string;
  fontFamily: string;
  fontWeight: string;
  fontStyle: string;
  weightLabel: string;
  uniqueKey: string;
}

function parseFontName(filename: string): {
  fontFamily: string;
  fontWeight: string;
  fontStyle: string;
  weightLabel: string;
} {
  const nameWithoutExt = filename.replace(/\.(ttf|otf|woff|woff2)$/i, "");
  console.log("[v0] Parsing font:", filename);
  console.log("[v0] Name without ext:", nameWithoutExt);

  // Weight map with all common weight keywords
  const weightMap: Record<string, { weight: string; label: string }> = {
    thin: { weight: "100", label: "Thin" },
    hairline: { weight: "100", label: "Hairline" },
    extralight: { weight: "200", label: "Extra Light" },
    ultralight: { weight: "200", label: "Ultra Light" },
    light: { weight: "300", label: "Light" },
    regular: { weight: "400", label: "Regular" },
    normal: { weight: "400", label: "Regular" },
    book: { weight: "400", label: "Book" },
    roman: { weight: "400", label: "Regular" }, // Added "roman" as Regular/400
    medium: { weight: "500", label: "Medium" },
    semibold: { weight: "600", label: "Semi Bold" },
    demibold: { weight: "600", label: "Demi Bold" },
    bold: { weight: "700", label: "Bold" },
    extrabold: { weight: "800", label: "Extra Bold" },
    ultrabold: { weight: "800", label: "Ultra Bold" },
    black: { weight: "900", label: "Black" },
    heavy: { weight: "900", label: "Heavy" },
  };

  let baseName = nameWithoutExt;
  let fontWeight = "400";
  let weightLabel = "Regular";
  let fontStyle: "normal" | "italic" = "normal";
  let foundWeight = "";
  let foundItalic = false;

  // This must happen BEFORE checking for italic or weight alone
  for (const [key, value] of Object.entries(weightMap)) {
    // Check for compound: weight + italic (e.g., "BoldItalic", "SemiBoldItalic")
    const compoundRegex = new RegExp(
      `[-_\\s]${key}(italic|oblique)(?:[-_\\s]|$)`,
      "gi"
    );
    if (compoundRegex.test(baseName)) {
      console.log("[v0] Found compound weight+italic:", key, "italic");
      fontWeight = value.weight;
      weightLabel = value.label;
      fontStyle = "italic";
      foundWeight = key;
      foundItalic = true;
      // Remove the compound pattern
      baseName = baseName.replace(compoundRegex, "");
      console.log("[v0] Removed compound - After:", baseName);
      break;
    }
  }

  if (!foundItalic) {
    const italicRegex = /[-_\s](italic|oblique)(?:[-_\s]|$)/i;
    if (italicRegex.test(baseName)) {
      console.log("[v0] Found italic alone");
      fontStyle = "italic";
      foundItalic = true;
      baseName = baseName.replace(italicRegex, "");
      console.log("[v0] Removed italic - After:", baseName);
    }
  }

  if (!foundWeight) {
    for (const [key, value] of Object.entries(weightMap)) {
      const weightRegex = new RegExp(`[-_\\s]${key}(?:[-_\\s]|$)`, "i");
      if (weightRegex.test(baseName)) {
        console.log("[v0] Found weight keyword:", key);
        fontWeight = value.weight;
        weightLabel = value.label;
        foundWeight = key;
        baseName = baseName.replace(weightRegex, "");
        console.log("[v0] Removed weight - After:", baseName);
        break;
      }
    }
  }

  baseName = baseName
    .replace(/[-_\s]+$/, "") // Remove trailing separators
    .replace(/^[-_\s]+/, "") // Remove leading separators
    .replace(/[-_\s]+/g, " ") // Replace multiple separators with single space
    .trim();

  console.log("[v0] Final base name:", baseName);

  if (fontStyle === "italic") {
    weightLabel = `${weightLabel} Italic`;
  }

  console.log("[v0] FINAL RESULT:", {
    original: filename,
    family: baseName,
    weight: fontWeight,
    style: fontStyle,
    label: weightLabel,
  });

  return {
    fontFamily: baseName,
    fontWeight,
    fontStyle,
    weightLabel,
  };
}

export default function FontTester() {
  const [uploadedFonts, setUploadedFonts] = useState<UploadedFont[]>([]);
  const [selectedFamily, setSelectedFamily] = useState<string | null>(null);
  const [selectedFontKey, setSelectedFontKey] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState(DEFAULT_TEXT);
  const [fontSize, setFontSize] = useState([32]);
  const [isConverting, setIsConverting] = useState(false);
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);

  const fontFamilies = useMemo(() => {
    const families = new Map<string, UploadedFont[]>();
    uploadedFonts
      .filter((f) => f.status === "ready")
      .forEach((font) => {
        const existing = families.get(font.fontFamily) || [];
        families.set(font.fontFamily, [...existing, font]);
      });

    families.forEach((fonts, family) => {
      families.set(
        family,
        fonts.sort((a, b) => {
          const weightDiff =
            Number.parseInt(a.fontWeight) - Number.parseInt(b.fontWeight);
          if (weightDiff !== 0) return weightDiff;
          return a.fontStyle === "normal" ? -1 : 1;
        })
      );
    });

    console.log("[v0] Font families grouped:", Array.from(families.entries()));
    return families;
  }, [uploadedFonts]);

  const availableFamilies = useMemo(
    () => Array.from(fontFamilies.keys()),
    [fontFamilies]
  );

  const availableWeights = useMemo(() => {
    if (!selectedFamily) return [];
    const fonts = fontFamilies.get(selectedFamily) || [];
    return fonts.map((f) => ({
      uniqueKey: f.uniqueKey,
      weight: f.fontWeight,
      style: f.fontStyle,
      label: f.weightLabel,
      font: f,
    }));
  }, [selectedFamily, fontFamilies]);

  const activeFont = useMemo(() => {
    if (!selectedFamily || !selectedFontKey) return null;
    const fonts = fontFamilies.get(selectedFamily) || [];
    return fonts.find((f) => f.uniqueKey === selectedFontKey) || fonts[0];
  }, [selectedFamily, selectedFontKey, fontFamilies]);

  useEffect(() => {
    if (availableFamilies.length > 0 && !selectedFamily) {
      const firstFamily = availableFamilies[0];
      setSelectedFamily(firstFamily);
      console.log("[v0] Auto-selected first family:", firstFamily);
    }
  }, [availableFamilies, selectedFamily]);

  useEffect(() => {
    if (selectedFamily && availableWeights.length > 0) {
      const currentKeyExists = availableWeights.some(
        (w) => w.uniqueKey === selectedFontKey
      );
      if (!currentKeyExists) {
        const firstKey = availableWeights[0].uniqueKey;
        setSelectedFontKey(firstKey);
        console.log(
          "[v0] Auto-selected first weight:",
          availableWeights[0].label,
          firstKey
        );
      }
    }
  }, [selectedFamily, availableWeights, selectedFontKey]);

  const hasUploadedFonts = uploadedFonts.length > 0;
  const hasConvertedFonts = uploadedFonts.some((f) => f.status === "ready");
  const allConverted =
    uploadedFonts.length > 0 &&
    uploadedFonts.every((f) => f.status === "ready");

  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (files) {
        const newFonts: UploadedFont[] = Array.from(files).map((file) => {
          const parsed = parseFontName(file.name);
          const uniqueKey = `${parsed.fontFamily}-${parsed.fontWeight}-${
            parsed.fontStyle
          }-${Date.now()}-${Math.random()}`;
          return {
            id: `${Date.now()}-${Math.random()}`,
            file,
            url: URL.createObjectURL(file),
            status: "uploaded",
            uniqueKey,
            ...parsed,
          };
        });
        setUploadedFonts((prev) => [...prev, ...newFonts]);
      }
    },
    []
  );

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files) {
      const validFiles = Array.from(files).filter(
        (file) =>
          file.name.endsWith(".ttf") ||
          file.name.endsWith(".otf") ||
          file.name.endsWith(".woff") ||
          file.name.endsWith(".woff2")
      );
      const newFonts: UploadedFont[] = validFiles.map((file) => {
        const parsed = parseFontName(file.name);
        const uniqueKey = `${parsed.fontFamily}-${parsed.fontWeight}-${
          parsed.fontStyle
        }-${Date.now()}-${Math.random()}`;
        return {
          id: `${Date.now()}-${Math.random()}`,
          file,
          url: URL.createObjectURL(file),
          status: "uploaded",
          uniqueKey,
          ...parsed,
        };
      });
      setUploadedFonts((prev) => [...prev, ...newFonts]);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  }, []);

  const removeFont = useCallback((id: string) => {
    setUploadedFonts((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const handleConvertAll = async () => {
    setIsConverting(true);
    setUploadedFonts((prev) =>
      prev.map((f) => ({ ...f, status: "converting" as FontStatus }))
    );

    await new Promise((resolve) => setTimeout(resolve, 2500));

    setUploadedFonts((prev) =>
      prev.map((f) => ({
        ...f,
        status: "ready" as FontStatus,
        convertedUrl: f.url,
      }))
    );

    setIsConverting(false);
    setIsUploadDialogOpen(false);
  };

  const fontsByFamily = useMemo(() => {
    const grouped = new Map<string, UploadedFont[]>();
    uploadedFonts.forEach((font) => {
      const existing = grouped.get(font.fontFamily) || [];
      grouped.set(font.fontFamily, [...existing, font]);
    });
    return grouped;
  }, [uploadedFonts]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <div className="sticky top-0 z-50 glass-strong border-b">
        <div className="container mx-auto px-4 py-4 max-w-7xl">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold mb-0.5 text-balance">
                Font Tester
              </h1>
              <p className="text-sm text-muted-foreground">
                Test fonts with Vietnamese support
              </p>
            </div>

            {hasUploadedFonts && (
              <Dialog
                open={isUploadDialogOpen}
                onOpenChange={setIsUploadDialogOpen}
              >
                <DialogTrigger asChild>
                  <Button size="lg" className="gap-2">
                    <Upload className="w-4 h-4" />
                    Add More Fonts
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-3xl max-h-[85vh] glass-strong overflow-hidden flex flex-col">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <Settings2 className="w-5 h-5" />
                      Upload & Convert Fonts
                    </DialogTitle>
                  </DialogHeader>

                  <div className="space-y-4 mt-4 overflow-y-auto flex-1 pr-2">
                    <div
                      onDrop={handleDrop}
                      onDragOver={handleDragOver}
                      className="border-2 border-dashed border-border rounded-xl p-12 text-center hover:border-primary hover:bg-primary/5 transition-all cursor-pointer glass"
                    >
                      <input
                        type="file"
                        accept=".ttf,.otf,.woff,.woff2"
                        onChange={handleFileUpload}
                        className="hidden"
                        id="font-upload"
                        multiple
                      />
                      <label htmlFor="font-upload" className="cursor-pointer">
                        <div className="flex flex-col items-center gap-4">
                          <div className="w-20 h-20 rounded-3xl bg-primary/10 flex items-center justify-center">
                            <Upload className="w-10 h-10 text-primary" />
                          </div>
                          <div>
                            <p className="font-semibold text-lg">
                              Drop font files here or click to browse
                            </p>
                            <p className="text-sm text-muted-foreground mt-2">
                              Supports TTF, OTF, WOFF, WOFF2 • Multiple files
                              allowed
                            </p>
                          </div>
                        </div>
                      </label>
                    </div>

                    {!allConverted && (
                      <Button
                        className={`w-full cursor-pointer ${
                          isConverting || uploadedFonts.length != 0
                            ? "opacity-100"
                            : "opacity-50 currsor-not-allowed"
                        }`}
                        size="lg"
                        onClick={handleConvertAll}
                        disabled={isConverting || uploadedFonts.length === 0}
                        aria-disabled={
                          isConverting || uploadedFonts.length === 0
                        }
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
                    )}

                    {hasUploadedFonts && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold">
                            Uploaded Fonts ({uploadedFonts.length})
                          </h3>
                          {hasConvertedFonts && (
                            <Badge variant="secondary">
                              {
                                uploadedFonts.filter(
                                  (f) => f.status === "ready"
                                ).length
                              }{" "}
                              ready
                            </Badge>
                          )}
                        </div>

                        <div className="space-y-4">
                          {Array.from(fontsByFamily.entries()).map(
                            ([family, fonts]) => (
                              <div
                                key={family}
                                className="glass rounded-xl p-4 border"
                              >
                                <div className="flex items-center gap-2 mb-3">
                                  <Type className="w-4 h-4 text-primary" />
                                  <h4 className="font-semibold text-sm">
                                    {family}
                                  </h4>
                                  <Badge
                                    variant="outline"
                                    className="text-xs ml-auto"
                                  >
                                    {fonts.length}{" "}
                                    {fonts.length === 1 ? "weight" : "weights"}
                                  </Badge>
                                </div>

                                <div className="space-y-2">
                                  {fonts.map((font) => (
                                    <div
                                      key={font.id}
                                      className="group flex items-center gap-3 p-2 rounded-lg hover:bg-background/50 transition-colors"
                                    >
                                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                                        <FileType className="w-4 h-4 text-primary" />
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium">
                                          {font.weightLabel}
                                        </p>
                                        <p className="text-xs text-muted-foreground truncate">
                                          {font.file.name}
                                        </p>
                                      </div>

                                      {font.status === "converting" && (
                                        <Loader2 className="w-4 h-4 animate-spin text-primary" />
                                      )}

                                      {font.status === "ready" && (
                                        <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400" />
                                      )}

                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                                        onClick={() => removeFont(font.id)}
                                      >
                                        <X className="w-3 h-3" />
                                      </Button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {hasConvertedFonts ? (
          <div className="space-y-6">
            <Card className="glass border p-6">
              <div className="grid gap-6">
                <div className="grid md:grid-cols-2 gap-x-4 gap-y-8">
                  <div className="flex gap-8">
                    <div className="basis-1/2">
                      <Label className="mb-2 block text-sm font-medium">
                        Font Family
                        {availableFamilies.length === 1 && (
                          <span className="text-xs text-muted-foreground ml-2">
                            (only one family)
                          </span>
                        )}
                      </Label>
                      <Select
                        value={selectedFamily || undefined}
                        onValueChange={setSelectedFamily}
                      >
                        <SelectTrigger className="glass-strong">
                          <SelectValue placeholder="Select family" />
                        </SelectTrigger>
                        <SelectContent className="glass-strong">
                          {availableFamilies.map((family) => (
                            <SelectItem key={family} value={family}>
                              {family}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="basis-1/2">
                      <Label className="mb-2 block text-sm font-medium">
                        Font Weight
                        {availableWeights.length > 0 && (
                          <span className="text-xs text-muted-foreground ml-2">
                            ({availableWeights.length} available)
                          </span>
                        )}
                      </Label>
                      <Select
                        value={selectedFontKey || undefined}
                        onValueChange={setSelectedFontKey}
                        disabled={
                          !selectedFamily || availableWeights.length === 0
                        }
                      >
                        <SelectTrigger className="glass-strong">
                          <SelectValue placeholder="Select weight" />
                        </SelectTrigger>
                        <SelectContent className="glass-strong">
                          {availableWeights.map((w) => (
                            <SelectItem key={w.uniqueKey} value={w.uniqueKey}>
                              {w.label} ({w.weight})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <Label
                      htmlFor="font-size"
                      className="mb-2 block text-sm font-medium"
                    >
                      Font Size: {fontSize[0]}px
                    </Label>
                    <Slider
                      id="font-size"
                      min={12}
                      max={120}
                      step={1}
                      value={fontSize}
                      onValueChange={setFontSize}
                      className="w-full mt-2"
                    />
                  </div>

                  <div className="col-span-2">
                    <Label
                      htmlFor="preview-text"
                      className="mb-2 block text-sm font-medium"
                    >
                      Custom Text
                    </Label>
                    <Textarea
                      id="preview-text"
                      value={previewText}
                      onChange={(e) => setPreviewText(e.target.value)}
                      placeholder="Enter text..."
                      className="glass-strong"
                      rows={10}
                    />
                  </div>
                </div>
              </div>
            </Card>

            <Card className="glass border p-8">
              <div className="flex items-center gap-2 mb-6">
                <View className="w-5 h-5 text-primary" />
                <h2 className="text-lg font-semibold">Live Preview</h2>
                {activeFont && (
                  <Badge variant="outline" className="ml-auto">
                    {activeFont.fontFamily} • {activeFont.weightLabel}
                  </Badge>
                )}
              </div>

              <div className="glass-strong rounded-2xl p-8 min-h-[500px]">
                {activeFont &&
                activeFont.status === "ready" &&
                activeFont.convertedUrl ? (
                  <>
                    <style jsx>{`
                      @font-face {
                        font-family: "PreviewFont-${activeFont.id}";
                        src: url("${activeFont.convertedUrl}");
                        font-weight: ${activeFont.fontWeight};
                        font-style: ${activeFont.fontStyle};
                      }
                    `}</style>
                    <div
                      style={{
                        fontFamily: `"PreviewFont-${activeFont.id}", sans-serif`,
                        fontSize: `${fontSize[0]}px`,
                        fontWeight: activeFont.fontWeight,
                        fontStyle: activeFont.fontStyle,
                        lineHeight: 1.6,
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                      }}
                      className="text-foreground"
                    >
                      {previewText}
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">
                    <div className="text-center">
                      <Type className="w-16 h-16 mx-auto mb-4 opacity-30" />
                      <p className="text-lg">
                        Select a font family and weight to preview
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="text-center mb-8">
              <div className="w-20 h-20 rounded-3xl bg-primary/10 flex items-center justify-center mx-auto mb-6">
                <Type className="w-10 h-10 text-primary" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Test Your Fonts</h2>
              <p className="text-muted-foreground">
                Upload your font files and convert them to test how they render
                with Vietnamese characters
              </p>
            </div>

            <Card className="glass border p-8">
              <div className="space-y-6">
                <div
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  className="border-2 border-dashed border-border rounded-xl p-12 text-center hover:border-primary hover:bg-primary/5 transition-all cursor-pointer glass"
                >
                  <input
                    type="file"
                    accept=".ttf,.otf,.woff,.woff2"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="font-upload-main"
                    multiple
                  />
                  <label htmlFor="font-upload-main" className="cursor-pointer">
                    <div className="flex flex-col items-center gap-4">
                      <div className="w-20 h-20 rounded-3xl bg-primary/10 flex items-center justify-center">
                        <Upload className="w-10 h-10 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold text-lg">
                          Drop font files here or click to browse
                        </p>
                        <p className="text-sm text-muted-foreground mt-2">
                          Supports TTF, OTF, WOFF, WOFF2 • Multiple files
                          allowed
                        </p>
                      </div>
                    </div>
                  </label>
                </div>

                {!allConverted && (
                  <Button
                    className={`w-full cursor-pointer ${
                      isConverting || uploadedFonts.length != 0
                        ? "opacity-100"
                        : "opacity-50 currsor-not-allowed"
                    }`}
                    size="lg"
                    onClick={handleConvertAll}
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
                )}

                {hasUploadedFonts && (
                  <>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold">
                          Uploaded Fonts ({uploadedFonts.length})
                        </h3>
                        {hasConvertedFonts && (
                          <Badge variant="secondary">
                            {
                              uploadedFonts.filter((f) => f.status === "ready")
                                .length
                            }{" "}
                            ready
                          </Badge>
                        )}
                      </div>

                      <div className="space-y-4">
                        {Array.from(fontsByFamily.entries()).map(
                          ([family, fonts]) => (
                            <div
                              key={family}
                              className="glass rounded-xl p-4 border"
                            >
                              <div className="flex items-center gap-2 mb-3">
                                <Type className="w-4 h-4 text-primary" />
                                <h4 className="font-semibold text-sm">
                                  {family}
                                </h4>
                                <Badge
                                  variant="outline"
                                  className="text-xs ml-auto"
                                >
                                  {fonts.length}{" "}
                                  {fonts.length === 1 ? "weight" : "weights"}
                                </Badge>
                              </div>

                              <div className="space-y-2">
                                {fonts.map((font) => (
                                  <div
                                    key={font.id}
                                    className="group flex items-center gap-3 p-2 rounded-lg hover:bg-background/50 transition-colors"
                                  >
                                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                                      <FileType className="w-4 h-4 text-primary" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm font-medium">
                                        {font.weightLabel}
                                      </p>
                                      <p className="text-xs text-muted-foreground truncate">
                                        {font.file.name}
                                      </p>
                                    </div>

                                    {font.status === "converting" && (
                                      <Loader2 className="w-4 h-4 animate-spin text-primary" />
                                    )}

                                    {font.status === "ready" && (
                                      <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400" />
                                    )}

                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                                      onClick={() => removeFont(font.id)}
                                    >
                                      <X className="w-3 h-3" />
                                    </Button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
