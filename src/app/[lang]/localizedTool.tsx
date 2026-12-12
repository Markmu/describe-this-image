import Link from "next/link";
import { notFound } from "next/navigation";
import Image from "next/image";
import { Aperture } from "lucide-react";
import { messages } from "@/lib/i18n/messages";
import {
  locales,
  localizedPath,
  paths,
  translations,
  tools,
  type ToolPath,
} from "@/lib/i18n/routes";
import { pageMetadata } from "@/lib/public-pages";
import { PageIntro } from "@/components/PageIntro";
import { SiteLanguage } from "@/components/SiteLanguage";
import { UserAuthButton } from "@/components/UserAuthButton";
import { SupportEmail } from "@/components/SupportEmail";
import { LocalWorkspace } from "@/components/image-tools/LocalWorkspace";

type Props = { params: Promise<{ lang: string }> };

export function localizedTool(path: ToolPath) {
  async function data(params: Props["params"]) {
    const { lang } = await params;
    const code = translations.find((key) => key === lang);
    if (!code) notFound();
    return { ...(await messages(code)), lang: code, path, task: tools[path] };
  }

  async function generateMetadata({ params }: Props) {
    const { lang, path, task, titles, content } = await data(params);
    return pageMetadata(
      localizedPath(lang, path),
      {
        title: titles[task],
        description: content[task],
      },
      path,
      locales[lang].og,
    );
  }

  async function Page({ params }: Props) {
    const { lang, path, titles, task, content, example, tips, ui } =
      await data(params);
    return (
      <>
        <header className="site-masthead local-header">
          <Link
            className="site-wordmark"
            href={localizedPath(lang, "/")}
            lang="en"
          >
            <Aperture aria-hidden size={25} />
            <span>
              Describe
              <br />
              this image.
            </span>
          </Link>
          <SiteLanguage lang={lang} path={path} label={ui.site} />
          <div className="local-login">
            <UserAuthButton loginLabel={ui.login} />
          </div>
        </header>
        <nav className="local-tools" aria-label={ui.tools}>
          {paths.map((item) => (
            <Link
              key={item}
              href={localizedPath(lang, item)}
              aria-current={path === item ? "page" : undefined}
            >
              {titles[tools[item]]}
            </Link>
          ))}
        </nav>
        <main id="main-content" className="reading-page local-page">
          <PageIntro compact title={titles[task]}>
            <p>{content[task]}</p>
            <p>{ui.offer}</p>
          </PageIntro>
          <LocalWorkspace task={task} ui={ui} lang={lang} />
          <div className="description-content">
            <section>
              <h2>
                {ui.example} · {titles[task]}
              </h2>
              <div className="description-example">
                {task === "ocr" ? (
                  <figure className="p-10 bg-white font-mono" lang="en">
                    Maple Café
                    <br />
                    Tea 3.00
                    <br />
                    Toast 4.50
                    <br />
                    Total 7.50
                  </figure>
                ) : (
                  <figure>
                    <Image
                      src="/images/editorial/landscape.jpg"
                      width={1600}
                      height={1068}
                      alt={example.alt}
                      sizes="(max-width:760px) 90vw, 412px"
                    />
                  </figure>
                )}
                <div>
                  <p>{example[task]}</p>
                  <h3 className="mt-6">{ui.check}</h3>
                  <p>{tips[task]}</p>
                </div>
              </div>
            </section>
          </div>
        </main>
        <footer className="local-tools">
          <span>© Describe This Image</span>
          <SupportEmail />
          <Link href="/pricing">{ui.price} (EN)</Link>
          <Link href="/privacy">{ui.privacy} (EN)</Link>
          <Link href="/blog" lang="en">
            Blog (EN)
          </Link>
          <Link href="/image-description-generator" lang="en">
            Batch (EN)
          </Link>
          <Link href="/terms" lang="en">
            Terms (EN)
          </Link>
          <Link href="/refund-policy" lang="en">
            Refunds (EN)
          </Link>
        </footer>
      </>
    );
  }
  return { Page, generateMetadata };
}
