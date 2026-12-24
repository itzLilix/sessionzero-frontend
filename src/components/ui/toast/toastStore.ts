import { create } from "zustand";
import { errorText } from "../../../api/mapError";

const LIFETIME_MS = 6000;

type Toast = { id: number; message: string };

type ToastStore = {
	toasts: Toast[];
	dismiss: (id: number) => void;
};

export const useToasts = create<ToastStore>((set) => ({
	toasts: [],
	dismiss: (id) =>
		set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

let lastId = 0;

/** Reports a failed action that has no form to show it in. */
export function showError(error: unknown) {
	const toast = { id: ++lastId, message: errorText(error) };
	// The same failure repeated replaces its earlier toast.
	useToasts.setState((s) => ({
		toasts: [...s.toasts.filter((t) => t.message !== toast.message), toast],
	}));
	setTimeout(() => useToasts.getState().dismiss(toast.id), LIFETIME_MS);
}
