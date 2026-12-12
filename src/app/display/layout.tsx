export const dynamic = "force-dynamic";

export default function DisplayLayout({ children }: LayoutProps<"/display">) {
  return <div className="flex min-h-dvh flex-col select-none">{children}</div>;
}
