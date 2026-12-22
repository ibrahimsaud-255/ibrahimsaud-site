"use client";

// يحمّل بكسل تيك توك في صفحة المنتج ويرسل ViewContent مرّة واحدة.
import { useEffect } from "react";
import { ttqContent, ttqTrack } from "@/lib/tiktokPixel";

export default function TikTokPixel({ sku, name, value }: { sku: string; name: string; value: number }) {
  useEffect(() => { ttqTrack("ViewContent", ttqContent(sku, name, value)); }, [sku, name, value]);
  return null;
}
