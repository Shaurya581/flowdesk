import type { LucideIcon } from "lucide-react";
export function State({
  icon: Icon,
  title,
  text,
  page = false,
  children,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  page?: boolean;
  children?: React.ReactNode;
}) {
  const Heading = page ? "h1" : "h3";
  return (
    <div className={"state" + (page ? " state-page" : "")}>
      <span className="state-icon">
        <Icon size={24} strokeWidth={1.6} aria-hidden />
      </span>
      <Heading>{title}</Heading>
      <p>{text}</p>
      {children && <div className="state-actions">{children}</div>}
    </div>
  );
}
