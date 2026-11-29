import { ArrowRight } from "lucide-react";

import { Container } from "../shared/Container";
import { Label } from "../shared/Label";
import { Mark } from "../shared/Mark";
import { Reveal } from "../shared/Reveal";
import { CONTACT_EMAIL, SOCIAL_LINKS } from "../../content/site";
import { INTERACTION } from "../../lib/interaction";

export function Footer() {
  return (
    <footer id="contact" className="py-24 border-t border-hairline">
      <Container>
        <Reveal className="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-0 items-end">

          <div>
            <Label as="p">Contact</Label>
            <h2 className="mt-3 max-w-[10ch] text-3xl md:text-4xl text-foreground leading-[1.08] font-display">
              Let's build something
              <br />
              worth building.
            </h2>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className={`mt-6 inline-flex items-center gap-2 text-body text-accent hover:gap-3 ${INTERACTION.border}`}
            >
              {CONTACT_EMAIL} <ArrowRight size={14} />
            </a>
          </div>

          <div className="md:text-right">
            <Mark size={48} alt="VK monogram" className="mb-8 md:ml-auto" />
            <div className="flex flex-wrap items-center gap-x-6 gap-y-4 md:justify-end">
              {SOCIAL_LINKS.map(({ icon: Icon, label, href }) => (
                <a
                  key={label}
                  href={href}
                  className={`flex items-center gap-2 text-caption text-muted-foreground group ${INTERACTION.color} hover:text-accent`}
                >
                  <Icon size={14} strokeWidth={1.5} />
                  <span className="relative inline-flex items-center pb-0.5">
                    {label}
                    <span className={`absolute left-0 -bottom-0.5 h-px w-0 bg-accent ${INTERACTION.underline} group-hover:w-full`} />
                  </span>
                </a>
              ))}
            </div>
            <Label as="p" className="mt-10 block">
              Vijay Krishna · {new Date().getFullYear()} · Bengaluru, India
            </Label>
          </div>

        </Reveal>
      </Container>
    </footer>
  );
}
