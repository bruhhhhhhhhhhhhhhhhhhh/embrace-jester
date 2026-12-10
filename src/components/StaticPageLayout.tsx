import { type ReactNode } from "react";
import NotificationBar from "@/components/NotificationBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

type StaticPageLayoutProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
};

const StaticPageLayout = ({ eyebrow, title, description, children }: StaticPageLayoutProps) => (
  <div className="min-h-screen bg-ej-black">
    <NotificationBar />
    <Header />
    <main id="main" className="mx-auto max-w-3xl px-5 pb-20 pt-10 lg:pt-16">
      <p className="label text-ej-mute">{eyebrow}</p>
      <h1 className="mt-3 text-[32px] font-extrabold leading-tight text-ej-bone font-wide lg:text-[44px]">{title}</h1>
      <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-ej-mute">{description}</p>
      <div className="mt-10 border-t border-ej-line pt-8 [&_a]:underline-offset-2">{children}</div>
    </main>
    <Footer />
  </div>
);

export default StaticPageLayout;
