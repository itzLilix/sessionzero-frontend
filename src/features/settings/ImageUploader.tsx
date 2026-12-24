import { useEffect, useMemo, useRef, useState } from "react";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import { useTranslation } from "react-i18next";
import { fieldText } from "../../i18n/errorText";
import { LIMITS } from "../../utils/formRules";

type ImageUploaderProps = {
	currentUrl?: string | null;
	file: File | null;
	onChange: (file: File | null) => void;
	variant: "avatar" | "banner" | "free";
	maxSizeMB?: number;
};

const { extensions } = LIMITS.upload;

const variantClasses = {
	avatar: "w-24 h-24 rounded-full bg-cover",
	banner: "w-128 h-24 rounded-lg bg-cover",
	free: "w-full h-24 rounded-lg bg-fit",
};

export default function ImageUploader({
	currentUrl,
	file,
	onChange,
	variant,
	maxSizeMB = LIMITS.upload.megabytes,
}: ImageUploaderProps) {
	// Re-renders the message when the language changes.
	useTranslation();
	const [rejected, setRejected] = useState<string | null>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const [isDragging, setIsDragging] = useState(false);

	const preview = useMemo(
		() => (file ? URL.createObjectURL(file) : null),
		[file],
	);

	useEffect(() => {
		return () => {
			if (preview) URL.revokeObjectURL(preview);
		};
	}, [preview]);

	const displayUrl = preview ?? currentUrl;
	const hasImage = Boolean(displayUrl);

	const handleFile = (selected?: File) => {
		if (!selected) return;
		// Like the server, judge the type by the extension.
		const name = selected.name.toLowerCase();
		if (!extensions.some((ext) => name.endsWith(ext)))
			return setRejected("unsupported");
		if (selected.size > maxSizeMB * 1024 * 1024)
			return setRejected("too_large");

		setRejected(null);
		onChange(selected);
	};

	return (
		<div className="flex flex-col items-center gap-4">
			<div
				onDragOver={(e) => {
					e.preventDefault();
					setIsDragging(true);
				}}
				onDragLeave={() => setIsDragging(false)}
				onDrop={(e) => {
					e.preventDefault();
					setIsDragging(false);
					handleFile(e.dataTransfer.files[0]);
				}}
				className={`${isDragging ? "ring-2 ring-(--accent)" : ""} ${variantClasses[variant]} border border-(--border) bg-center bg-no-repeat flex items-center justify-center text-(--text-secondary)`}
				style={
					hasImage
						? { backgroundImage: `url(${displayUrl})` }
						: undefined
				}
			>
				{!hasImage && (
					<Icon name={variant === "avatar" ? "person" : "image"} />
				)}
				<input
					ref={inputRef}
					type="file"
					accept={extensions.join(",")}
					className="hidden"
					onChange={(e) => {
						handleFile(e.target.files?.[0]);
						e.target.value = "";
					}}
				/>
			</div>
			<div className="flex flex-col gap-2">
				<Button
					variant="secondary"
					csize="sm"
					onClick={() => inputRef.current?.click()}
				>
					Изменить
				</Button>

				<Button
					variant="secondary"
					csize="sm"
					onClick={() => {
						setRejected(null);
						onChange(null);
					}}
					disabled={!hasImage}
				>
					Удалить
				</Button>
			</div>
			{rejected && (
				<p className="max-w-64 text-center text-sm text-(--error)">
					{fieldText("file", rejected, { max: maxSizeMB })}
				</p>
			)}
		</div>
	);
}
