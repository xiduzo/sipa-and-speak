function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

export function extractNameFromEmail(email: string): {
  name: string;
  surname: string;
} {
  const local = email.split("@")[0] ?? "";
  const parts = local.split(".");

  const [first = "", second] = parts;
  if (second !== undefined) {
    return { name: capitalize(first), surname: capitalize(second) };
  }

  return { name: "", surname: capitalize(first) };
}
