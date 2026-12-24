const UNITS = ["Б", "КБ", "МБ", "ГБ"];

export function formatFileSize(bytes: number) {
	let value = bytes;
	let unit = 0;
	while (value >= 1024 && unit < UNITS.length - 1) {
		value /= 1024;
		unit++;
	}
	const text = value.toLocaleString("ru", {
		maximumFractionDigits: value < 10 && unit > 0 ? 1 : 0,
	});
	return `${text} ${UNITS[unit]}`;
}

/** The extension without the dot, or an empty string. */
export function fileExtension(name: string) {
	const dot = name.lastIndexOf(".");
	return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

const ICONS: Record<string, string[]> = {
	picture_as_pdf: ["pdf"],
	image: ["jpg", "jpeg", "png", "gif", "webp", "svg", "bmp", "psd"],
	audio_file: ["mp3", "wav", "ogg", "oga", "opus", "flac", "m4a", "aac"],
	video_file: ["mp4", "webm", "mov", "mkv", "avi", "m4v", "ogv"],
	folder_zip: ["zip", "rar", "7z", "tar", "gz"],
	description: ["txt", "md", "doc", "docx", "odt", "rtf"],
	table_chart: ["xls", "xlsx", "ods", "csv"],
};

export function fileIcon(name: string) {
	const ext = fileExtension(name);
	return (
		Object.keys(ICONS).find((icon) => ICONS[icon].includes(ext)) ?? "draft"
	);
}
