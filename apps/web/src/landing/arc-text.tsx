"use client";

import { gsap } from "gsap";
import { useEffect, useRef } from "react";

interface ArcTextProps {
  lines: readonly string[];
  as?: "h1" | "h2";
  className?: string;
  play?: boolean;
}

export function ArcText({ lines, as: Tag = "h2", className = "", play }: ArcTextProps) {
  const rootRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const root = rootRef.current!;
    const letters = root.querySelectorAll("[data-letter]");
    const isManual = play !== undefined;
    const context = gsap.context(() => {
      gsap.fromTo(
        letters,
        { opacity: 0, y: "0.75em", x: "0.22em", rotate: 20, filter: "blur(5px)" },
        {
          opacity: 1,
          y: 0,
          x: 0,
          rotate: 0,
          filter: "blur(0px)",
          duration: 1.15,
          ease: "power3.out",
          stagger: 0.026,
          paused: isManual && !play,
          clearProps: "filter,willChange",
          scrollTrigger: isManual ? undefined : { trigger: root, start: "top 82%", toggleActions: "play none none reverse" },
        },
      );
    }, root);
    return () => context.revert();
  }, [play]);

  return (
    <Tag ref={rootRef} className={`display ${className}`} aria-label={lines.join(" ")}>
      {lines.map((line) => (
        <span key={line} className="block" aria-hidden="true">
          {line.split(" ").map((word, index) => (
            <span key={`${word}${index}`} className="inline-block whitespace-pre">
              {[...word].map((letter, position) => (
                <span key={position} data-letter className="inline-block origin-bottom-left opacity-0">
                  {letter}
                </span>
              ))}
              {index < line.split(" ").length - 1 && <span className="inline-block">&nbsp;</span>}
            </span>
          ))}
        </span>
      ))}
    </Tag>
  );
}
