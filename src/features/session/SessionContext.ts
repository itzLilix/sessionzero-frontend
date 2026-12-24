import { createContext, useContext } from "react";
import type { SessionRole } from "./access";
import type { SessionResponse } from "../../types/session";

interface SessionContextType {
	role: SessionRole;
	sessionData: SessionResponse;
}

export const SessionContext = createContext<SessionContextType | undefined>(
	undefined,
);

export function useSessionRole() {
	const context = useContext(SessionContext);
	if (!context) {
		throw new Error("useSessionRole must be used within SessionProvider");
	}
	return context;
}
