import { AuthForm } from "@/components/auth-form";
import { safeReturnPath } from "@/lib/auth-path";

export const metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <AuthForm register next={safeReturnPath((await searchParams).next)} />;
}
