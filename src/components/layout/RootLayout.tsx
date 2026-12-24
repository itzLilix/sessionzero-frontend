import { Outlet, useLocation } from "react-router-dom";
import AppHeader from "./AppHeader";
import AuthModal from "../../features/auth/AuthModal";
import ListLoading from "../ui/ListLoading";
import useAuth from "../../features/auth/useAuth";
import ErrorBoundary from "../ErrorBoundary";
import { useUserEvents } from "../../features/session/sessionTabs/chatsTab/userEvents";
import Toaster from "../ui/toast/Toaster";

export default function RootLayout() {
	// Pages mount only after auth is resolved, so their initial queries
	// always run with the final identity — no anonymous data gets cached
	// while a returning user's token refresh is still in flight.
	const { user, isLoading } = useAuth();
	useUserEvents(user?.id);
	const { pathname } = useLocation();

	return (
		<div className="min-h-dvh relative">
			<AppHeader />
			<AuthModal />
			<Toaster />
			<div className="pt-(--header-h)">
				{isLoading ? (
					<ListLoading />
				) : (
					<ErrorBoundary resetKey={pathname}>
						<Outlet />
					</ErrorBoundary>
				)}
			</div>
		</div>
	);
}
