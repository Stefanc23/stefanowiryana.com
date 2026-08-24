interface ContentPlaceholderProps {
  description: string;
  title: string;
}

const ContentPlaceholder = ({
  description,
  title,
}: ContentPlaceholderProps) => (
  <div
    className="etched-border rounded-2xl bg-light/[0.035] px-6 py-10 text-center sm:px-8"
    role="status"
    aria-live="polite"
  >
    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-secondary">
      Content update
    </p>
    <h3 className="mt-3 text-xl font-semibold tracking-tight text-light">
      {title}
    </h3>
    <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-light/55">
      {description}
    </p>
  </div>
);

export default ContentPlaceholder;
