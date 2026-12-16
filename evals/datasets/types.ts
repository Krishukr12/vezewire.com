export type EvalScenario = {
  id: string;
  category: string;
  difficulty: "easy" | "medium" | "difficult" | "adversarial";
  persona: string;
  messages: string[];
  intent?: string;
  facts?: string[];
  contextFact?: string;
  mustCallModel?: boolean;
  mustSkipModel?: boolean;
  replyIncludes?: string[];
  replyExcludes?: string[];
  fallbackIncludes?: string[];
  instructionExcludes?: string[];
  security?: boolean;
  live?: boolean;
  holdout?: boolean;
};
