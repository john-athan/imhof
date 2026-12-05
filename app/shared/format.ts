import { lang, locale } from "./i18n";
export const meters = (m: number): string => m < 50 ? `${Math.max(0, Math.round(m / 5) * 5)} m` : m < 950 ? `${Math.round(m / 10) * 10} m` : m < 9950 ? `${(m / 1000).toFixed(1).replace(".", lang() === "de" ? "," : ".")} km` : `${Math.round(m / 1000)} km`;
export const minutes = (s: number): string => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`; };
export const clock = (d: Date | number | string): string => new Date(d).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });
