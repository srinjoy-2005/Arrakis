import { AuthForm } from "@/components/auth-form";
import { safeReturnPath } from "@/lib/auth-path";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <AuthForm register={false} next={safeReturnPath((await searchParams).next)} />;
}
