interface ErrorAlertProps {
  error: string;
}

export function ErrorAlert({ error }: ErrorAlertProps) {
  return (
    <div className="mb-6 px-5 py-4 bg-[var(--error-bg)] text-[var(--error)] rounded-xl border border-[var(--error-border)]">
      {error}
    </div>
  );
}
