import { HandArrowDown, HandArrowUp, Wrench, type Icon } from "@phosphor-icons/react";
import { ENDINGS, type Ending } from "@truce/sdk";

interface EndingCopy {
  icon: Icon;
  title: string;
  client: string;
  freelancer: string;
}

export const ENDING_ORDER = ENDINGS;

export const ENDING_COPY: Record<Ending, EndingCopy> = {
  clientKeepsWork: {
    icon: HandArrowDown,
    title: "Client keeps the work",
    client: "Most you’d pay to keep it as it is",
    freelancer: "Least you’d take to hand it over",
  },
  freelancerKeepsWork: {
    icon: HandArrowUp,
    title: "Freelancer keeps the work",
    client: "Most you’d pay to walk away",
    freelancer: "Least you’d take to walk away with it",
  },
  fixAndFinish: {
    icon: Wrench,
    title: "Fix and finish",
    client: "Most you’d pay once it’s fixed",
    freelancer: "Least you’d take to fix it",
  },
};
