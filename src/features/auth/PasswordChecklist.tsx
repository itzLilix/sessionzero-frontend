import clsx from "clsx";
import { useTranslation } from "react-i18next";
import Icon from "../../components/ui/Icon";
import { PASSWORD_CHECKS } from "../../utils/formRules";

export default function PasswordChecklist({ value }: { value: string }) {
	const { t } = useTranslation();

	return (
		<ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
			{PASSWORD_CHECKS.map(({ label, params, met }) => {
				const done = met(value);
				return (
					<li
						key={label}
						className={clsx(
							"flex items-center gap-2",
							done ? "text-(--success)" : "text-(--text-secondary)",
						)}
					>
						<Icon
							name={done ? "check" : "close"}
							className="text-sm!"
						/>
						<span>{t(`password.${label}`, { ...params })}</span>
					</li>
				);
			})}
		</ul>
	);
}
