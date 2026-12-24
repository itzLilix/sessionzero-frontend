import type { ReactNode } from "react";
import clsx from "clsx";
import Icon from "../../../../components/ui/Icon";
import { errorText } from "../../../../api/mapError";
import {
	fileExtension,
	fileIcon,
	formatFileSize,
} from "../../../../utils/file";
import { SessionRelation } from "../../access";
import { useSessionRole } from "../../SessionContext";
import { downloadFile } from "./api";

/** What can be done with a file of a message. */
export function FileActions({
	chatId,
	fileId,
	pending,
	onError,
}: {
	chatId: string;
	fileId: string;
	/** The message isn't on the server yet, so its files can't be opened. */
	pending: boolean;
	onError: (text: string | null) => void;
}) {
	const isMaster = useSessionRole().role.is(SessionRelation.Master);

	const download = () => {
		onError(null);
		downloadFile(chatId, fileId).catch((e) => onError(errorText(e)));
	};

	return (
		<>
			{isMaster && (
				// TODO: goes live together with the files of the session tab.
				<FileButton
					icon="note_add"
					label="Добавить в файлы сессии (скоро)"
					disabled
				/>
			)}
			<FileButton
				icon="download"
				label="Скачать"
				disabled={pending}
				onClick={download}
			/>
		</>
	);
}

export function FileCard({
	name,
	size,
	error,
	progress,
	thumbnail,
	leading,
	details,
	className,
	children,
}: {
	name: string;
	size: number;
	error?: string | null;
	/** From 0 to 1 while the file uploads. */
	progress?: number;
	/** Replaces the icon. */
	thumbnail?: string;
	/** Replaces the icon too. */
	leading?: ReactNode;
	/** Replaces the type and size. */
	details?: ReactNode;
	className?: string;
	children: ReactNode;
}) {
	const ext = fileExtension(name);
	return (
		<div
			className={clsx(
				"relative overflow-hidden min-w-0 flex items-center gap-3 rounded-lg border border-(--border) p-2",
				className,
			)}
		>
			{leading ? (
				leading
			) : thumbnail ? (
				<img
					src={thumbnail}
					alt=""
					className="w-10 h-10 rounded-md object-cover shrink-0"
				/>
			) : (
				<Icon
					name={fileIcon(name)}
					className="text-3xl! text-(--accent) shrink-0"
				/>
			)}
			<div className="min-w-0 flex-1">
				<p title={name} className="truncate text-(--text-primary)">
					{name}
				</p>
				{details && !error ? (
					details
				) : (
					<p
						title={error ?? undefined}
						className={clsx(
							"truncate text-sm",
							error ? "text-(--error)" : "text-(--text-muted)",
						)}
					>
						{error ??
							[ext.toUpperCase(), formatFileSize(size)]
								.filter(Boolean)
								.join(" · ")}
					</p>
				)}
			</div>
			<div className="flex shrink-0">{children}</div>
			{progress !== undefined && (
				<div
					className="absolute bottom-0 left-0 h-0.5 bg-(--accent) transition-[width]"
					style={{ width: `${progress * 100}%` }}
				/>
			)}
		</div>
	);
}

export function FileButton({
	icon,
	label,
	disabled,
	onClick,
}: {
	icon: string;
	label: string;
	disabled?: boolean;
	onClick?: () => void;
}) {
	return (
		<button
			type="button"
			aria-label={label}
			title={label}
			disabled={disabled}
			onClick={onClick}
			className="p-1 rounded-md flex items-center justify-center text-(--text-secondary) hover:text-(--text-primary) transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default disabled:hover:text-(--text-secondary)"
		>
			<Icon name={icon} className="text-xl!" />
		</button>
	);
}
