/** The stages, loaded once from the backend, which is where they're defined. */

import { createContext, useContext } from "react";

import type { Stage, StageName } from "@/lib/types";

export const StagesContext = createContext<Stage[]>([]);

export function useStages() {
  const stages = useContext(StagesContext);
  return {
    stages,
    usualProbability: (name: StageName) => stages.find((stage) => stage.name === name)!.probability,
  };
}
