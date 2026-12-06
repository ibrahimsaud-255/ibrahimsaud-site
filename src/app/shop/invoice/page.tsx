import type { Metadata } from "next";
import "@/components/v2/v2.css";
import "@/components/v2/shop.css";
import Shell from "@/components/v2/Shell";
import Nav from "@/components/v2/Nav";
import Footer from "@/components/v2/Footer";
import InvoiceView from "@/components/v2/shop/InvoiceView";

// الفاتورة الرسميّة لطلب مدفوع — تُفتح من رابط الإيميل أو صفحة الطلب (?o=&k=)، وتُطبع/تُحفظ PDF.
export const metadata: Metadata = {
  title: "فاتورة — المتجر | إبراهيم سعود",
  robots: { index: false, follow: false },
  referrer: "no-referrer", // الرابط يحمل مفتاح الفاتورة: لا يتسرّب لأيّ موقع آخر
};

export default function InvoicePage() {
  return (
    <Shell>
      <Nav />
      <main className="v2-shop-thanks-main v2-inv-main">
        <div className="v2-wrap">
          <InvoiceView />
        </div>
      </main>
      <Footer />
    </Shell>
  );
}
