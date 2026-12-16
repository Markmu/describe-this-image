import test from "node:test";
import assert from "node:assert/strict";
import { LANGUAGES } from "../image-input";
import { messages } from "../i18n/messages";
import {
  locales,
  translations,
  paths,
  tools,
  localizedPath,
  resolvePage,
  languageUrls,
} from "../i18n/routes";

test("translated routes round trip, preserve English and omit untranslated pages", () => {
  const origin = "https://describethisimage.com";
  for (const path of paths) {
    const links = languageUrls(path, origin)!;
    assert.equal(links["x-default"], new URL(path, origin).href);
    assert.equal(links.en, links["x-default"]);
    assert.equal(Object.keys(links).length, translations.length + 2);
    for (const lang of translations) {
      const route = localizedPath(lang, path);
      assert.deepEqual(resolvePage(route), { lang, path });
      assert.equal(links[locales[lang].tag], origin + route);
    }
  }
  assert.equal(languageUrls("/admin", origin), undefined);
  for (const url of ["/en", "/zh/missing", "/api", "/ru/account", "/xyz"])
    assert.equal(resolvePage(url), null);
});

test("each translated tool has text, examples, guidance and a valid output language", async () => {
  for (const lang of translations) {
    const dict = await messages(lang);
    assert.ok(LANGUAGES.includes(locales[lang].output));
    for (const task of Object.values(tools)) {
      for (const field of [dict.content, dict.titles, dict.example, dict.tips])
        assert.ok(field[task].trim());
    }
    assert.ok(Object.values(dict.ui).every((value) => value.trim()));
  }
});

import { library } from "../i18n/library";
import { articles } from "../../app/(public)/blog/articles";
import { publicPages } from "../public-pages";
import sitemap from "../../app/sitemap";
import { accountReturnPath } from "../account/navigation";

test("all published pages have one canonical sitemap entry per language", async () => {
  const expected = [
    ...Object.keys(publicPages),
    ...articles.map((a) => "/blog/" + a.slug),
  ];
  assert.deepEqual(new Set(paths), new Set(expected));
  const urls = sitemap().map((entry) => entry.url);
  assert.equal(
    new Set(urls).size,
    expected.length * Object.keys(locales).length,
  );
  assert.ok(urls.every((url) => !url.endsWith("/")));
  const reference = await library("zh");
  for (const lang of translations) {
    const dict = await library(lang);
    assert.equal(
      accountReturnPath("/" + lang + "/pricing"),
      "/" + lang + "/pricing",
    );
    for (const path of paths) {
      const entry = dict[path];
      assert.ok(entry.title && entry.description && entry.blocks.length);
      assert.ok(
        entry.blocks.every(
          (block) => block.text.trim() && !block.text.includes("▁"),
        ),
      );
      assert.deepEqual(
        entry.blocks.map((b) => b.kind),
        reference[path].blocks.map((b) => b.kind),
      );
    }
  }
  assert.equal(accountReturnPath("//other.example/pricing"), "/pricing");
});

test("localized guides preserve English section counts and the four example outputs", async () => {
  const headings = {
    "/": 4,
    "/alt-text-generator": 6,
    "/image-caption-generator": 7,
    "/describe-this-image-in-detail": 5,
    "/image-to-prompt": 6,
    "/extract-text-from-image": 6,
    "/chat-with-image": 6,
  } as const;
  for (const lang of translations) {
    const pages = await library(lang);
    for (const [path, count] of Object.entries(headings)) {
      const entry = pages[path as keyof typeof headings];
      assert.equal(entry.blocks.filter((b) => b.kind === "h2").length, count);
    }
    for (const i of [13, 15, 17, 19])
      assert.equal(pages["/"].blocks[i].kind, "dd");
    for (const a of articles)
      assert.equal(
        pages[("/blog/" + a.slug) as keyof typeof pages].blocks.filter(
          (b) => b.kind === "h2",
        ).length,
        a.sections.length,
      );
  }
});

import { readFileSync } from "node:fs";
import type { Translation } from "../i18n/routes";

/** The English section, read from the page source so the checks cannot drift from /privacy. */
function englishSection() {
  const source = readFileSync(
    new URL("../../app/(public)/privacy/page.tsx", import.meta.url),
    "utf8",
  );
  const section = source.slice(
    source.indexOf('<section id="chrome-extension"'),
    source.indexOf('<section id="privacy-questions"'),
  );
  const text = (s: string) =>
    s
      .replace(/<SupportEmail \/>/g, "support@describethisimage.com")
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, "&")
      .replace(/<[^>]+>/g, "");
  return [...section.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((m) =>
    text(m[1]),
  );
}
/** Sentences per paragraph; names that contain dots are masked so they cannot count as ends. */
function sentences(text: string) {
  const masked = text.replace(
    /describethisimage\.com|chrome\.storage\.(?:session|local)|PVUV\.ai/g,
    "x",
  );
  if (masked.includes("。")) return (masked.match(/[。！？]/g) ?? []).length;
  return (masked.match(/[.!?](?=[\s»”’")\]]|$)/g) ?? []).length;
}
// Key facts of each paragraph in each language's own wording. Each entry maps a fact to the
// text that must appear in the paragraph the English source has it in.
type Fact = Record<
  | "webStore"
  | "altText"
  | "extensionId"
  | "neverUploaded"
  | "tokens"
  | "survives"
  | "repick"
  | "memory"
  | "singleUseCode"
  | "grant30"
  | "signOut"
  | "manageBilling"
  | "revokeOnSite"
  | "refreshHash"
  | "uninstall"
  | "clearingDoesNot"
  | "analyticsOnly"
  | "noAnalyticsEvents"
  | "contact",
  string
>;
const facts: Record<"en" | Translation, Fact> = {
  en: {
    webStore: "Chrome Web Store",
    altText: "alt text",
    extensionId: "extension ID",
    neverUploaded:
      "Page addresses, page HTML, cookies and browsing history are never uploaded",
    tokens: "access and refresh tokens",
    survives:
      "survives closing and reopening, or reloading, the side panel within the same browser session",
    repick: "after the side panel closes you have to choose that file again",
    memory: "side panel's memory",
    singleUseCode: "single-use code",
    grant30: "expires 30 days after you connect and is not extended by use",
    signOut: "Sign out",
    manageBilling: "Manage billing",
    revokeOnSite: "revoke the sign-in on the website under Manage billing",
    refreshHash: "hash of the refresh token",
    uninstall: "Removing the extension deletes its local storage",
    clearingDoesNot: "does not remove the extension's settings or tokens",
    analyticsOnly: "run on the website's public pages only",
    noAnalyticsEvents: "sends no analytics events",
    contact:
      "Include the extension name and your account email. Leave out passwords and private images",
  },
  zh: {
    webStore: "Chrome 网上应用店",
    altText: "替代文本",
    extensionId: "扩展 ID",
    neverUploaded: "网页地址、网页 HTML、Cookie 和浏览记录一律不上传",
    tokens: "访问令牌和刷新令牌",
    survives: "关闭并重新打开或重新加载侧边栏后仍然保留",
    repick: "侧边栏关闭后，您需要重新选择该文件",
    memory: "侧边栏的内存",
    singleUseCode: "一次性授权码",
    grant30: "30 天后过期，且不会因使用而延长",
    signOut: "“退出登录”",
    manageBilling: "“管理账单”",
    revokeOnSite: "在网站的“管理账单”页面撤销该次登录",
    refreshHash: "刷新令牌的哈希",
    uninstall: "移除扩展会删除其本地存储",
    clearingDoesNot: "不会删除扩展的设置或令牌",
    analyticsOnly: "仅在网站的公开页面上运行",
    noAnalyticsEvents: "不发送任何分析事件",
    contact: "注明扩展名称和您的账户邮箱。请勿包含密码和私密图片",
  },
  "zh-tw": {
    webStore: "Chrome 線上應用程式商店",
    altText: "替代文字",
    extensionId: "擴充功能 ID",
    neverUploaded: "網頁網址、網頁 HTML、Cookie 與瀏覽記錄一律不上傳",
    tokens: "存取權杖與重新整理權杖",
    survives: "關閉並重新開啟或重新載入側邊面板後仍會保留",
    repick: "側邊面板關閉後，您必須重新選擇該檔案",
    memory: "側邊面板的記憶體",
    singleUseCode: "單次使用的授權碼",
    grant30: "30 天後到期，且不會因使用而延長",
    signOut: "「登出」",
    manageBilling: "「管理帳單」",
    revokeOnSite: "在網站的「管理帳單」中撤銷該次登入",
    refreshHash: "重新整理權杖的雜湊值",
    uninstall: "移除擴充功能會刪除其本機儲存空間",
    clearingDoesNot: "不會移除擴充功能的設定或權杖",
    analyticsOnly: "只在網站的公開頁面上運作",
    noAnalyticsEvents: "不會傳送任何分析事件",
    contact: "註明擴充功能名稱與您的帳戶電子郵件。請勿包含密碼與私密圖片",
  },
  de: {
    webStore: "Chrome Web Store",
    altText: "Alternativtext",
    extensionId: "Erweiterungs-ID",
    neverUploaded:
      "Seitenadressen, Seiten-HTML, Cookies und Browserverlauf werden niemals hochgeladen",
    tokens: "Zugriffs- und Aktualisierungstoken",
    survives:
      "übersteht das Schließen und erneute Öffnen oder das Neuladen der Seitenleiste innerhalb derselben Browsersitzung",
    repick: "sodass Sie die Datei nach dem Schließen der Seitenleiste erneut auswählen müssen",
    memory: "Arbeitsspeicher der Seitenleiste",
    singleUseCode: "einmalig verwendbaren Code",
    grant30: "läuft 30 Tage nach dem Verbinden ab und wird durch Nutzung nicht verlängert",
    signOut: '"Abmelden"',
    manageBilling: '"Rechnungen verwalten"',
    revokeOnSite: 'auf der Website unter "Rechnungen verwalten" widerrufen',
    refreshHash: "Hash des Aktualisierungstokens",
    uninstall: "Das Entfernen der Erweiterung löscht ihren lokalen Speicher",
    clearingDoesNot: "entfernt die Einstellungen oder Token der Erweiterung nicht",
    analyticsOnly: "läuft nur auf den öffentlichen Seiten der Website",
    noAnalyticsEvents: "sendet keine Analyse-Ereignisse",
    contact:
      "Geben Sie den Namen der Erweiterung und Ihre Konto-E-Mail-Adresse an. Lassen Sie Passwörter und private Bilder weg",
  },
  es: {
    webStore: "Chrome Web Store",
    altText: "texto alternativo",
    extensionId: "ID de extensión",
    neverUploaded:
      "Las direcciones de las páginas, el HTML de las páginas, las cookies y el historial de navegación nunca se suben",
    tokens: "tokens de acceso y de actualización",
    survives:
      "se conserva al cerrar y volver a abrir el panel lateral, o al recargarlo, dentro de la misma sesión del navegador",
    repick: "tras cerrar el panel lateral, tienes que volver a elegir ese archivo",
    memory: "memoria del panel lateral",
    singleUseCode: "código de un solo uso",
    grant30: "caduca 30 días después de conectar y no se prolonga por el uso",
    signOut: '"Cerrar sesión"',
    manageBilling: '"Gestionar facturación"',
    revokeOnSite:
      'revocar el inicio de sesión en el sitio web, en "Gestionar facturación"',
    refreshHash: "hash del token de actualización",
    uninstall: "Quitar la extensión elimina su almacenamiento local",
    clearingDoesNot: "no elimina los ajustes ni los tokens de la extensión",
    analyticsOnly: "se ejecuta solo en las páginas públicas del sitio web",
    noAnalyticsEvents: "no envía ningún evento de analítica",
    contact:
      "Incluye el nombre de la extensión y el correo electrónico de tu cuenta. No incluyas contraseñas ni imágenes privadas",
  },
  fr: {
    webStore: "Chrome Web Store",
    altText: "texte alternatif",
    extensionId: "ID d'extension",
    neverUploaded:
      "Les adresses des pages, le HTML des pages, les cookies et l'historique de navigation ne sont jamais envoyés",
    tokens: "jetons d'accès et d'actualisation",
    survives:
      "survit à la fermeture et à la réouverture, ou au rechargement, du panneau latéral au cours de la même session du navigateur",
    repick: "après la fermeture du panneau latéral, vous devez choisir à nouveau ce fichier",
    memory: "mémoire du panneau latéral",
    singleUseCode: "code à usage unique",
    grant30:
      "expire 30 jours après l'établissement de la liaison et n'est pas prolongée par l'utilisation",
    signOut: '"Se déconnecter"',
    manageBilling: '"Gestion du paiement"',
    revokeOnSite: 'révoquer la connexion sur le site web, dans "Gestion du paiement"',
    refreshHash: "hachage du jeton d'actualisation",
    uninstall: "Retirer l'extension supprime son stockage local",
    clearingDoesNot: "ne supprime pas les paramètres ni les jetons de l'extension",
    analyticsOnly: "ne s'exécute que sur les pages publiques du site web",
    noAnalyticsEvents: "n'envoie aucun événement d'analyse",
    contact:
      "Indiquez le nom de l'extension et l'adresse e-mail de votre compte. N'incluez pas de mots de passe ni d'images privées",
  },
  it: {
    webStore: "Chrome Web Store",
    altText: "testo alternativo",
    extensionId: "ID estensione",
    neverUploaded:
      "Gli indirizzi delle pagine, l'HTML delle pagine, i cookie e la cronologia di navigazione non vengono mai caricati",
    tokens: "token di accesso e di aggiornamento",
    survives:
      "sopravvive alla chiusura e alla riapertura, o al ricaricamento, del pannello laterale all'interno della stessa sessione del browser",
    repick: "dopo la chiusura del pannello laterale devi scegliere di nuovo quel file",
    memory: "memoria del pannello laterale",
    singleUseCode: "codice a uso unico",
    grant30: "scade 30 giorni dopo la connessione e non viene prolungato dall'utilizzo",
    signOut: '"Esci"',
    manageBilling: '"Gestisci fatturazione"',
    revokeOnSite: 'revocare l\'accesso sul sito web, in "Gestisci fatturazione"',
    refreshHash: "hash del token di aggiornamento",
    uninstall: "Rimuovere l'estensione elimina la sua archiviazione locale",
    clearingDoesNot: "non rimuove le impostazioni né i token dell'estensione",
    analyticsOnly: "viene eseguita solo sulle pagine pubbliche del sito web",
    noAnalyticsEvents: "non invia alcun evento di analisi",
    contact:
      "Indica il nome dell'estensione e l'indirizzo email del tuo account. Ometti password e immagini private",
  },
  ja: {
    webStore: "Chrome ウェブストア",
    altText: "代替テキスト",
    extensionId: "拡張機能 ID",
    neverUploaded:
      "ページのアドレス、ページの HTML、Cookie、閲覧履歴は決してアップロードされません",
    tokens: "アクセストークンとリフレッシュトークン",
    survives: "サイドパネルを閉じて開き直したり、再読み込みしたりしても保持され",
    repick: "サイドパネルを閉じた後はそのファイルを選び直す必要があります",
    memory: "サイドパネルのメモリ",
    singleUseCode: "1回限りのコード",
    grant30: "接続から 30 日後に失効して使用によって延長されることはなく",
    signOut: "「ログアウト」",
    manageBilling: "「管理（請求）」",
    revokeOnSite: "ウェブサイトの「管理（請求）」でもログインを失効させることができ",
    refreshHash: "リフレッシュトークンのハッシュ",
    uninstall: "拡張機能を削除すると、そのローカルストレージは削除されます",
    clearingDoesNot: "拡張機能の設定やトークンは削除されません",
    analyticsOnly: "ウェブサイトの公開ページのみで実行されます",
    noAnalyticsEvents: "解析イベントを送信しません",
    contact:
      "拡張機能名とアカウントのメールアドレスを記載してください。パスワードやプライベートな画像は含めないでください",
  },
  ko: {
    webStore: "Chrome 웹 스토어",
    altText: "대체 텍스트",
    extensionId: "확장 프로그램 ID",
    neverUploaded:
      "페이지 주소, 페이지 HTML, 쿠키, 인터넷 사용 기록은 결코 업로드되지 않습니다",
    tokens: "액세스 토큰과 갱신 토큰",
    survives: "사이드 패널을 닫았다가 다시 열거나 다시 로드해도 유지되며",
    repick: "사이드 패널을 닫은 후에는 해당 파일을 다시 선택해야 합니다",
    memory: "사이드 패널의 메모리",
    singleUseCode: "일회용 코드",
    grant30: "연결 후 30일이 지나면 만료되며 사용해도 연장되지 않고",
    signOut: '"로그아웃"',
    manageBilling: '"결제 관리"',
    revokeOnSite: '웹사이트의 "결제 관리"에서도 로그인을 철회할 수 있으며',
    refreshHash: "갱신 토큰의 해시",
    uninstall: "확장 프로그램을 삭제하면 로컬 저장소가 삭제됩니다",
    clearingDoesNot: "확장 프로그램의 설정이나 토큰은 삭제되지 않습니다",
    analyticsOnly: "웹사이트의 공개 페이지에서만 실행됩니다",
    noAnalyticsEvents: "분석 이벤트를 보내지 않습니다",
    contact:
      "확장 프로그램 이름과 계정 이메일을 포함해 주세요. 비밀번호나 개인 이미지는 포함하지 마십시오",
  },
  pt: {
    webStore: "Chrome Web Store",
    altText: "texto alternativo",
    extensionId: "ID de extensão",
    neverUploaded:
      "Endereços de páginas, HTML de páginas, cookies e histórico de navegação nunca são enviados",
    tokens: "tokens de acesso e de atualização",
    survives:
      "sobrevive ao fechamento e à reabertura, ou ao recarregamento, do painel lateral dentro da mesma sessão do navegador",
    repick: "depois que o painel lateral é fechado, você precisa escolher esse arquivo de novo",
    memory: "memória do painel lateral",
    singleUseCode: "código de uso único",
    grant30: "expira 30 dias depois da conexão e não é prorrogado pelo uso",
    signOut: '"Sair"',
    manageBilling: '"Gerenciar cobranças"',
    revokeOnSite: 'revogar o login no site, em "Gerenciar cobranças"',
    refreshHash: "hash do token de atualização",
    uninstall: "Remover a extensão exclui o armazenamento local dela",
    clearingDoesNot: "não remove as configurações nem os tokens da extensão",
    analyticsOnly: "é executada apenas nas páginas públicas do site",
    noAnalyticsEvents: "não envia nenhum evento de análise",
    contact:
      "Inclua o nome da extensão e o e-mail da sua conta. Não inclua senhas ou imagens privadas",
  },
  ru: {
    webStore: "Chrome Web Store",
    altText: "альтернативный текст",
    extensionId: "ID расширения",
    neverUploaded:
      "Адреса страниц, HTML-код страниц, cookie и история браузера никогда не загружаются",
    tokens: "токены доступа и обновления",
    survives:
      "сохраняется при закрытии и повторном открытии или перезагрузке боковой панели в том же сеансе браузера",
    repick: "после закрытия боковой панели нужно снова выбрать этот файл",
    memory: "памяти боковой панели",
    singleUseCode: "одноразовый код",
    grant30: "истекает через 30 дней после подключения и не продлевается при использовании",
    signOut: "«Выйти»",
    manageBilling: "«Управление платежами»",
    revokeOnSite: "Отозвать вход можно и на сайте в разделе «Управление платежами»",
    refreshHash: "хеш токена обновления",
    uninstall: "Удаление расширения удаляет его локальное хранилище",
    clearingDoesNot: "не удаляет настройки и токены расширения",
    analyticsOnly: "запускается только на публичных страницах сайта",
    noAnalyticsEvents: "не отправляет никакие события аналитики",
    contact:
      "Укажите название расширения и адрес электронной почты вашего аккаунта. Не включайте пароли и личные изображения",
  },
};
// Which paragraph (0-based, as in the English source) carries which fact.
const factParagraphs = [
  ["extensionId", "neverUploaded"],
  ["webStore", "altText"],
  ["tokens", "survives", "repick", "memory", "singleUseCode"],
  ["grant30", "signOut", "manageBilling", "revokeOnSite", "refreshHash", "uninstall", "clearingDoesNot"],
  ["analyticsOnly", "noAnalyticsEvents"],
  ["contact"],
] as const;
// The wording of the retired short notes ("available in English and Simplified Chinese only").
const notePattern =
  /English|英文|英語|영어|inglês|inglese|Inglisch|anglais|inglés|английск|简体中文|簡體中文|簡体字|중국어|chino|chinois|Chinesisch|cinese|китайск/;

test("every localized privacy page carries the full Chrome extension section", async () => {
  const english = englishSection();
  assert.equal(english.length, 6, "EN: six paragraphs in #chrome-extension");
  assert.deepEqual(
    english.map(sentences),
    [6, 5, 6, 7, 3, 3],
    "EN: sentence count per paragraph (update the translations when this changes)",
  );
  for (const lang of translations) {
    const entry = (await library(lang))["/privacy"];
    const extension = entry.extension;
    assert.ok(extension, `${lang}: missing extension section`);
    assert.ok(extension.heading.trim(), `${lang}: missing heading`);
    // Every language publishes the full section; the note is retired.
    assert.equal(extension.translated, true, `${lang}: not released with the full text`);
    assert.equal(
      extension.paragraphs.length,
      english.length,
      `${lang}: paragraph count differs from English`,
    );
    assert.ok(
      extension.paragraphs.every(
        (text) => text.trim() === text && !text.includes("▁"),
      ),
      `${lang}: empty or broken paragraph`,
    );
    assert.ok(
      !notePattern.test(extension.paragraphs.join("\n")),
      `${lang}: a short note is still in place instead of the full text`,
    );
    // Same item-by-item structure: one translated sentence per English sentence.
    assert.deepEqual(
      extension.paragraphs.map(sentences),
      english.map(sentences),
      `${lang}: sentence count per paragraph differs from English`,
    );
    // Same names in every language.
    const text = extension.paragraphs.join("\n");
    for (const name of [
      "chrome.storage.local",
      "chrome.storage.session",
      "describethisimage.com",
      "Cloudflare R2",
      "support@describethisimage.com",
      "HTML",
    ])
      assert.ok(text.includes(name), `${lang}: missing ${name}`);
    // The key facts, in the paragraphs the English source has them in.
    for (const [i, names] of factParagraphs.entries())
      for (const name of names)
        assert.ok(
          extension.paragraphs[i].includes(facts[lang][name]),
          `${lang}: paragraph ${i + 1} lacks the ${name} fact (${facts[lang][name]})`,
        );
    // "Privacy questions" stays the last heading, so the section is inserted before it;
    // the extension entry stays after the blocks so no block index shifts.
    assert.equal(entry.blocks.filter((b) => b.kind === "h2").length, 8, `${lang}: section count`);
    assert.deepEqual(Object.keys(entry), ["title", "description", "blocks", "extension"], `${lang}: key order`);
  }
});
