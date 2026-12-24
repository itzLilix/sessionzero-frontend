import type { ReactNode } from "react";
import { useCurrentUser } from "./queries";
import { AuthContext } from "./useAuth";

export function AuthProvider({ children }: { children: ReactNode }) {
	const { data: user, isLoading } = useCurrentUser();
	return (
		<AuthContext.Provider value={{ user: user ?? null, isLoading }}>
			{children}
		</AuthContext.Provider>
	);
}
