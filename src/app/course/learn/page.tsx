import type { Metadata } from "next";
import "@/components/v2/v2.css";
import "@/components/v2/shop.css";
import "@/components/v2/course/learn.css";
import Shell from "@/components/v2/Shell";
import LearnView from "@/components/v2/course/LearnView";

// منصّة الدورة للمشتركين: الدخول برمز البريد، والمحتوى كلّه من الدالّة «course» (supabase/functions/course).
// مخفيّة: noindex، بلا روابط من الموقع، وليست في sitemap.ts.
export const metadata: Metadata = {
  title: "دروسك | إبراهيم سعود",
  robots: { index: false, follow: false, nocache: true },
};

export default function Learn() {
  return (
    <Shell>
      <LearnView />
    </Shell>
  );
}
