import { Outlet, useLocation } from "react-router-dom";
import AppHeader from "./AppHeader";
import AuthModal from "../../features/auth/AuthModal";
import ListLoading from "../ui/ListLoading";
import useAuth from "../../features/auth/AuthProvider";
import ErrorBoundary from "../ErrorBoundary";

export default function RootLayout() {
	// Pages mount only after auth is resolved, so their initial queries
	// always run with the final identity — no anonymous data gets cached
	// while a returning user's token refresh is still in flight.
	const { isLoading } = useAuth();
	const { pathname } = useLocation();

	return (
		<div className="min-h-dvh relative">
			<AppHeader />
			<AuthModal />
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
