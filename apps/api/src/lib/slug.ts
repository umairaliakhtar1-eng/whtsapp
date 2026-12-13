export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export function uniqueSlug(base: string): string {
  const slug = slugify(base) || "org";
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${slug}-${suffix}`;
}
