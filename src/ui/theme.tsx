import { createContext, useContext } from "react";
import type { Tokens } from "../theme/tokens";

export const TokensContext = createContext<Tokens | null>(null);

export function useTokens(): Tokens {
  const t = useContext(TokensContext);
  if (!t) throw new Error("useTokens outside TokensContext");
  return t;
}
