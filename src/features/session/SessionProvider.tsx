import type { ReactNode } from "react";
import type { SessionRole } from "./access";
import type { SessionResponse } from "../../types/session";
import { SessionContext } from "./SessionContext";

export function SessionProvider({
	children,
	role,
	sessionData,
}: {
	children: ReactNode;
	role: SessionRole;
	sessionData: SessionResponse;
}) {
	return (
		<SessionContext.Provider value={{ role, sessionData }}>
			{children}
		</SessionContext.Provider>
	);
}
