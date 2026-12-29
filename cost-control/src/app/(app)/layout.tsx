import { Navbar } from "@/components/Navbar";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-7xl px-5 py-10">{children}</main>
    </>
  );
}
