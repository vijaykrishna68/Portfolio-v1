import { useState } from "react";

import { Container } from "../shared/Container";
import { Headline } from "../shared/Headline";
import { Reveal } from "../shared/Reveal";
import { SectionLabel } from "../shared/SectionLabel";
import { timeline } from "../../content/projects";

import { TimelineItem } from "./TimelineItem";

export function Timeline() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section id="timeline" className="py-36 border-t border-hairline">
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">

          <Reveal delay={0} className="lg:col-span-3">
            <SectionLabel>Timeline</SectionLabel>
            <Headline as="h2" className="mt-3 max-w-[10ch] text-display-section text-foreground leading-[1.08]">
              How I got here.
            </Headline>
            <p className="mt-4 text-caption text-muted-foreground leading-[1.7] max-w-[20rem]">
              A non-linear path through code, curiosity, and occasional chaos.
            </p>
          </Reveal>

          <div className="lg:col-span-7 lg:col-start-5">
            <div className="relative">
              <div className="absolute left-[7px] top-3 bottom-3 w-px bg-border-subtle" />
              {timeline.map((item, index) => {
                const isOpen = open === index;
                return (
                  <Reveal key={index} delay={index * 60}>
                    <TimelineItem
                      item={item}
                      index={index}
                      isOpen={isOpen}
                      onToggle={() => setOpen(isOpen ? null : index)}
                    />
                  </Reveal>
                );
              })}
            </div>
          </div>

        </div>
      </Container>
    </section>
  );
}
