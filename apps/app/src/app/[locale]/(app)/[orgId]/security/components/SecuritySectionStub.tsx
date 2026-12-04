// Presentational stub for security-workspace sections that are scaffolded in
// the IA but whose full screens land in later increments. Keeps the nav
// coherent (no 404s) and signals intent.
export function SecuritySectionStub({
  title,
  description,
  note,
}: {
  title: string;
  description: string;
  note?: string;
}) {
  return (
    <div className="flex flex-col gap-2 p-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="max-w-xl text-sm text-muted-foreground">{description}</p>
      <div className="mt-4 max-w-xl rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        {note ?? 'Coming soon — part of the new security workspace build.'}
      </div>
    </div>
  );
}
