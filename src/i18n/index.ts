import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import dice from "./locales/ru/dice.json";
import errors from "./locales/ru/errors.json";

// Only error and validation texts and the dice are translated so far. A new language is a
// sibling of locales/ru with the same keys.
i18n.use(initReactI18next).init({
	resources: { ru: { errors, dice } },
	lng: "ru",
	fallbackLng: "ru",
	ns: ["errors", "dice"],
	defaultNS: "errors",
	interpolation: { escapeValue: false }, // React escapes already
	initAsync: false,
});

export default i18n;
