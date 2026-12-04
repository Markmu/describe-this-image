"use client";

import { useRef, type ReactNode } from "react";
import { DescriberTool, type DescriberToolHandle } from "@/components/DescriberTool";
import { ReadingMasthead } from "@/components/ReadingMasthead";

export function HomeReadingWorkspace({ children }: { children: ReactNode }) {
  const tool = useRef<DescriberToolHandle>(null);

  return <>
    <ReadingMasthead onSelectSample={sample => tool.current?.selectSample(sample)} />
    <section className="reading-workspace" aria-labelledby="workspace-title">
      {children}
      <DescriberTool ref={tool} />
    </section>
  </>;
}
