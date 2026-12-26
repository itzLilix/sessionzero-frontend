import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { refreshTokens, sessionApi } from "./axios";

const RECONNECT_BASE_DELAY_MS = 1000;
const RECONNECT_MAX_DELAY_MS = 15000;
const REFRESH_RETRY_DELAY_MS = 300;

export const ConnectionStatus = {
	Connecting: "connecting",
	Open: "open",
	Closed: "closed",
} as const;

export type ConnectionStatus =
	(typeof ConnectionStatus)[keyof typeof ConnectionStatus];

function wsBaseURL(): string {
	const httpBase = sessionApi.defaults.baseURL ?? window.location.origin;
	const url = new URL(httpBase, window.location.origin);
	url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
	return url.toString().replace(/\/+$/, "");
}

/** Owns a websocket to the session service: connects, reconnects with backoff
 * and hands over parsed messages. */
export function useReconnectingSocket(
	/** Below the API root, e.g. "/ws/me"; null keeps the socket closed. */
	path: string | null,
	handlers: {
		onMessage: (message: unknown) => void;
		/** Open, for the first time or again. */
		onOpen?: () => void;
		/** Open again after a break, during which events may have been missed. */
		onReconnect?: () => void;
		/** Return true to give up on this path. */
		onClose?: (code: number) => boolean;
	},
) {
	const [status, setStatus] = useState<ConnectionStatus>(
		ConnectionStatus.Connecting,
	);
	const wsRef = useRef<WebSocket | null>(null);

	const onMessage = useEffectEvent(handlers.onMessage);
	const onOpen = useEffectEvent(() => handlers.onOpen?.());
	const onReconnect = useEffectEvent(() => handlers.onReconnect?.());
	const onClose = useEffectEvent(
		(code: number) => handlers.onClose?.(code) ?? false,
	);

	useEffect(() => {
		if (!path) return;

		let closedByUs = false;
		let attempt = 0;
		let timer: number | undefined;
		let refreshedThisCycle = false;
		let openedBefore = false;

		function connect() {
			setStatus(ConnectionStatus.Connecting);

			let reachedOpen = false;
			const ws = new WebSocket(`${wsBaseURL()}${path}`);
			wsRef.current = ws;

			ws.onopen = () => {
				if (closedByUs) return;
				reachedOpen = true;
				attempt = 0;
				refreshedThisCycle = false;
				setStatus(ConnectionStatus.Open);
				onOpen();
				if (openedBefore) onReconnect();
				openedBefore = true;
			};

			ws.onmessage = (event) => {
				if (closedByUs) return;
				let message: unknown;
				try {
					message = JSON.parse(event.data);
				} catch {
					return;
				}
				onMessage(message);
			};

			ws.onclose = (event) => {
				// A socket we replaced must not touch the state of its successor.
				if (closedByUs) return;
				setStatus(ConnectionStatus.Closed);
				if (onClose(event.code)) return;

				// Closed without ever opening — with both tokens HttpOnly, this is
				// the only way we can detect "token was probably expired" at all.
				// Try one refresh, retry; if the refresh token's dead too, this
				// falls through to normal capped backoff below and the person
				// eventually needs to re-auth via whatever your app's global
				// 401-handling already does for REST calls.
				if (!reachedOpen && !refreshedThisCycle) {
					refreshedThisCycle = true;
					refreshTokens()
						.catch(() => {
							// Refresh token's dead too — nothing more to do here.
						})
						.finally(() => {
							if (closedByUs) return;
							timer = window.setTimeout(
								connect,
								REFRESH_RETRY_DELAY_MS,
							);
						});
					return;
				}

				const delay = Math.min(
					RECONNECT_BASE_DELAY_MS * 2 ** attempt,
					RECONNECT_MAX_DELAY_MS,
				);
				attempt += 1;
				timer = window.setTimeout(connect, delay);
			};

			ws.onerror = () => ws.close();
		}

		connect();

		return () => {
			closedByUs = true;
			window.clearTimeout(timer);
			wsRef.current?.close();
			wsRef.current = null;
		};
	}, [path]);

	const send = useCallback((message: object): boolean => {
		const ws = wsRef.current;
		if (!ws || ws.readyState !== WebSocket.OPEN) return false;
		ws.send(JSON.stringify(message));
		return true;
	}, []);

	return { status, send };
}
