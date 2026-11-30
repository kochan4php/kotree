// Structured data is data, not markup: one script shape for every page.
// The root layout passes a nonce; page-level blocks keep their existing shape.
export default function JsonLd({ data, nonce }: { data: unknown; nonce?: string }) {
  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
