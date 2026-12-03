// Only the curated question bank contains rich HTML. All application controls
// and labels are React elements; data is never used as executable event markup.
export function Rich({
  html,
  className,
  lang,
}: {
  html: string;
  className?: string;
  lang?: string;
}) {
  return (
    <div
      className={className}
      lang={lang}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
