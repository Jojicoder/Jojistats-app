import { createContext } from "react"

/** Opponent names this team has recorded before, offered while typing. */
export const OpponentNamesContext = createContext<string[]>([])
