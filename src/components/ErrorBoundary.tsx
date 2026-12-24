import { Component, type ErrorInfo, type ReactNode } from "react";
import Button from "./ui/Button";

type Props = {
	children: ReactNode;
	/** Changing it clears the error, e.g. the pathname on navigation. */
	resetKey?: string;
};
type State = { failed: boolean };

/** Shows a fallback instead of a blank page when rendering throws. */
export default class ErrorBoundary extends Component<Props, State> {
	state: State = { failed: false };

	static getDerivedStateFromError(): State {
		return { failed: true };
	}

	componentDidUpdate(prev: Props) {
		if (this.state.failed && prev.resetKey !== this.props.resetKey) {
			this.setState({ failed: false });
		}
	}

	componentDidCatch(error: Error, info: ErrorInfo) {
		console.error("Render failed", error, info.componentStack);
	}

	render() {
		if (!this.state.failed) return this.props.children;
		return (
			<div className="flex flex-col items-center gap-4 py-12 text-(--text-secondary) text-base">
				<p>Что-то пошло не так</p>
				<Button onClick={() => window.location.reload()}>
					Обновить страницу
				</Button>
			</div>
		);
	}
}
