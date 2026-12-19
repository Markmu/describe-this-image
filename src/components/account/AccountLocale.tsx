"use client";
import { createContext, useContext } from "react";
import { accountText, english, type AccountCopy } from "@/lib/account/text";

const LocaleContext = createContext(english);
export function AccountLocale({ copy, children }: { copy: AccountCopy; children: React.ReactNode }) {
  return <LocaleContext.Provider value={copy}>{children}</LocaleContext.Provider>;
}
export function useAccountText() {
  return accountText(useContext(LocaleContext));
}
