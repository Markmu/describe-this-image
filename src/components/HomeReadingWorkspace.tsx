"use client";

import type { WorkspaceCopy } from "@/lib/i18n/layout";
import { useRef, type ReactNode } from "react";
import { DescriberTool, type DescriberToolHandle } from "@/components/DescriberTool";
import { ReadingMasthead } from "@/components/ReadingMasthead";

export function HomeReadingWorkspace({ children, copy }: { children: ReactNode; copy?: WorkspaceCopy }) {
  const tool = useRef<DescriberToolHandle>(null);

  return (
    <>
      <ReadingMasthead
        copy={copy}
        onUpload={() => tool.current?.browse()}
        onFile={(file) => tool.current?.upload(file)}
      />
      <section className="reading-workspace" aria-labelledby="workspace-title">
        {children}
        <DescriberTool localeCopy={copy} initialSampleId={null} ref={tool} />
      </section>
    </>
  );
}
