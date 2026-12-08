import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";

export type MetaField = { name: string; values?: unknown[] };

export type NormalizedLead = {
  name: string | null;
  phone: string | null;
  email: string | null;
};

/** Convert Meta field_data into the small, consistent contact shape used by the app. */
export function normalizeMetaFields(
  fields: MetaField[] | undefined,
  defaultCountry: CountryCode = "IN",
): NormalizedLead {
  const values = new Map<string, string>();

  for (const field of fields ?? []) {
    const value = field.values?.find((item) => typeof item === "string" && item.trim());
    if (typeof value === "string") values.set(field.name.toLowerCase(), value.trim());
  }

  const firstName = values.get("first_name") ?? values.get("firstname");
  const lastName = values.get("last_name") ?? values.get("lastname");
  const fullName =
    values.get("full_name") ??
    values.get("name") ??
    [firstName, lastName].filter(Boolean).join(" ");

  return {
    name: fullName?.trim() || null,
    phone: normalizePhone(values.get("phone_number") ?? values.get("phone") ?? values.get("mobile"), defaultCountry),
    email: normalizeEmail(values.get("email")),
  };
}

/** Return E.164 for valid numbers; null for missing or invalid values. */
export function normalizePhone(
  rawPhone: string | undefined,
  defaultCountry: CountryCode = "IN",
): string | null {
  if (!rawPhone) return null;

  const parsed = parsePhoneNumberFromString(rawPhone, defaultCountry);
  return parsed?.isValid() ? parsed.number : null;
}

function normalizeEmail(rawEmail: string | undefined): string | null {
  if (!rawEmail) return null;
  const email = rawEmail.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}