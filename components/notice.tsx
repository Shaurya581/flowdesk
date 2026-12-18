import { CircleCheck, Info, TriangleAlert } from "lucide-react";
const icons = { info: Info, success: CircleCheck, error: TriangleAlert };
export function Notice({
  tone = "info",
  children,
}: {
  tone?: keyof typeof icons;
  children: React.ReactNode;
}) {
  const Icon = icons[tone];
  return (
    <div
      className={"notice " + tone}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon size={17} aria-hidden />
      <div>{children}</div>
    </div>
  );
}
