import { useTranslation } from "react-i18next";
import CloseButton from "../CloseButton";
import { useToasts } from "./toastStore";

export default function Toaster() {
	const { t } = useTranslation();
	const toasts = useToasts((s) => s.toasts);
	const dismiss = useToasts((s) => s.dismiss);

	return (
		<div
			role="alert"
			className="fixed bottom-4 right-4 z-60 flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-2"
		>
			{toasts.map((toast) => (
				<div
					key={toast.id}
					className="flex items-center gap-3 rounded-xl border border-(--error) bg-(--bg-card) p-3 text-base text-(--text-primary) animate-fade-in"
				>
					<span className="flex-1">{toast.message}</span>
					<CloseButton
						onClose={() => dismiss(toast.id)}
						aria-label={t("client.close")}
					/>
				</div>
			))}
		</div>
	);
}
