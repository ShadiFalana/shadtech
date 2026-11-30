"use client";

import { useSyncExternalStore } from "react";
import "./global-error.css";

const copy = {
  en: {
    title: "Something went wrong",
    body: "Please reload the page. If the problem continues, contact support.",
    action: "Try again",
  },
  ar: {
    title: "حدث خطأ ما",
    body: "يرجى إعادة تحميل الصفحة. إذا استمرت المشكلة، تواصل مع الدعم.",
    action: "حاول مرة أخرى",
  },
} as const;

function subscribeDocument(listener: () => void) {
  if (typeof document === "undefined") return () => {};
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang", "class"],
  });
  return () => observer.disconnect();
}

function getLocaleSnapshot(): "en" | "ar" {
  if (typeof document === "undefined") return "en";
  return document.documentElement.lang === "ar" ? "ar" : "en";
}

function getLocaleServerSnapshot(): "en" {
  return "en";
}

function getDarkSnapshot() {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

function getDarkServerSnapshot() {
  return false;
}

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const locale = useSyncExternalStore(subscribeDocument, getLocaleSnapshot, getLocaleServerSnapshot);
  const dark = useSyncExternalStore(subscribeDocument, getDarkSnapshot, getDarkServerSnapshot);

  const text = copy[locale];

  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className={dark ? "ge-dark" : undefined}>
      <body className="ge-page">
        <div className="ge-center">
          <div className="ge-card">
            <h1 className="ge-title">{text.title}</h1>
            <p className="ge-body">{text.body}</p>
            <button type="button" onClick={reset} className="ge-button">
              {text.action}
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
