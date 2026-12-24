import { createContext, useContext } from "react";
import type { IUser } from "../../types/user";

type AuthContextValue = { user: IUser | null; isLoading: boolean };

export const AuthContext = createContext<AuthContextValue | null>(null);

export default function useAuth() {
	const ctx = useContext(AuthContext);
	if (!ctx) throw new Error("useAuth must be used within AuthProvider");
	return ctx;
}
