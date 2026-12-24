import { useState, type ReactNode } from "react";
import clsx from "clsx";
import Icon from "../../../../components/ui/Icon";
import { errorText } from "../../../../api/mapError";
import type { MessageAttachment } from "../../../../types/chat";
import {
	fileExtension,
	fileIcon,
	formatFileSize,
} from "../../../../utils/file";
import { SessionRelation } from "../../access";
import { useSessionRole } from "../../SessionContext";
import { downloadFile } from "./api";
import type { Upload } from "./uploads";

/** The files of a message. */
export function MessageAttachments({
	chatId,
	attachments,
	pending,
}: {
	chatId: string;
	attachments?: MessageAttachment[];
	/** The message isn't on the server yet, so its files can't be opened. */
	pending: boolean;
}) {
	if (!attachments?.length) return null;
	return (
		<div className="flex flex-col gap-2 pt-1">
			{attachments.map((file) => (
				<AttachmentCard
					key={file.id}
					chatId={chatId}
					file={file}
					pending={pending}
				/>
			))}
		</div>
	);
}

function AttachmentCard({
	chatId,
	file,
	pending,
}: {
	chatId: string;
	file: MessageAttachment;
	pending: boolean;
}) {
	const isMaster = useSessionRole().role.is(SessionRelation.Master);
	const [error, setError] = useState<string | null>(null);

	const download = () => {
		setError(null);
		downloadFile(chatId, file.id).catch((e) => setError(errorText(e)));
	};

	return (
		<FileCard
			name={file.fileName}
			size={file.sizeBytes}
			error={error}
			className="max-w-md bg-(--bg-surface)"
		>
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
		</FileCard>
	);
}

/** The files being added to the next message. */
export function UploadTray({
	uploads,
	rejected,
	onRemove,
	onRetry,
}: {
	uploads: Upload[];
	rejected: string[];
	onRemove: (key: string) => void;
	onRetry: (upload: Upload) => void;
}) {
	if (uploads.length === 0 && rejected.length === 0) return null;
	return (
		<div className="flex flex-col gap-1.5 px-2 pb-2">
			{rejected.map((text) => (
				<p key={text} className="text-sm text-(--error) wrap-anywhere">
					{text}
				</p>
			))}
			<div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto">
				{uploads.map((u) => (
					<FileCard
						key={u.key}
						name={u.file.name}
						size={u.file.size}
						error={u.error}
						progress={
							u.attachment || u.error ? undefined : u.progress
						}
						className="bg-(--bg-elevated)"
					>
						{u.error && (
							<FileButton
								icon="refresh"
								label="Повторить"
								onClick={() => onRetry(u)}
							/>
						)}
						<FileButton
							icon="close"
							label="Убрать"
							onClick={() => onRemove(u.key)}
						/>
					</FileCard>
				))}
			</div>
		</div>
	);
}

function FileCard({
	name,
	size,
	error,
	progress,
	className,
	children,
}: {
	name: string;
	size: number;
	error?: string | null;
	/** From 0 to 1 while the file uploads. */
	progress?: number;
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
			<Icon
				name={fileIcon(name)}
				className="text-3xl! text-(--accent) shrink-0"
			/>
			<div className="min-w-0 flex-1">
				<p title={name} className="truncate text-(--text-primary)">
					{name}
				</p>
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

function FileButton({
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
