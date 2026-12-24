import type { FieldProblem } from "../i18n/errorText";

export class AppError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "AppError";
	}
}

export class ApiError extends AppError {
	public status?: number;
	public code?: string;
	public fields: FieldProblem[];

	constructor(
		message: string,
		status?: number,
		code?: string,
		fields: FieldProblem[] = [],
	) {
		super(message);
		this.name = "ApiError";
		this.status = status;
		this.code = code;
		this.fields = fields;
	}
}
