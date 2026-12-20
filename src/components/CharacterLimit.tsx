import { useState } from "react";
import type { Locale } from "@/lib/i18n/routes";
import { MAX_DESCRIPTION_CHARS, validCharacterLimit } from "@/lib/image-input";

const labels = {
  en: ["Max characters per description", "No limit"],
  zh: ["每条描述的字符上限", "不限"],
  "zh-tw": ["每則描述的字元上限", "不限"],
  ja: ["説明ごとの最大文字数", "制限なし"],
  ko: ["설명당 최대 글자 수", "제한 없음"],
  es: ["Máximo de caracteres por descripción", "Sin límite"],
  fr: ["Caractères maximum par description", "Sans limite"],
  de: ["Max. Zeichen pro Beschreibung", "Unbegrenzt"],
  it: ["Caratteri massimi per descrizione", "Nessun limite"],
  pt: ["Máximo de caracteres por descrição", "Sem limite"],
  ru: ["Лимит символов в описании", "Без ограничения"],
};

export function useCharacterLimit(lang: Locale, busy: boolean) {
  const [value, setValue] = useState("");
  const [label, placeholder] = labels[lang];
  const limit = value === "" ? undefined : Number(value);
  const invalid = value !== "" && (!/^\d+$/.test(value) || !validCharacterLimit(limit));
  const field = (
    <label className="character-limit">
      {label}
      <input
        type="text"
        inputMode="numeric"
        value={value}
        disabled={busy}
        placeholder={placeholder}
        aria-invalid={invalid}
        onChange={(event) => setValue(event.target.value.trim())}
      />
      {invalid && <span role="alert">1–{MAX_DESCRIPTION_CHARS}</span>}
    </label>
  );
  return { field, invalid, limit };
}
