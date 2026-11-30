import { getViewer } from "@/lib/auth";
import { redirect } from "next/navigation";
import { loginPath } from "@/lib/auth-path";
import { Suspense } from "react";
import { CreatePostForm } from "@/components/create-post-form";

export const metadata = { title: "Publish Tool · Arrakis" };

export default async function CreatePage({ searchParams }: { searchParams: Promise<{ hackathon?: string }> }) {
  const viewer = await getViewer();
  if (!viewer) {
    const hackathon = (await searchParams).hackathon;
    redirect(loginPath(typeof hackathon === "string" ? `/create?hackathon=${encodeURIComponent(hackathon)}` : "/create"));
  }
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[780px] px-4 sm:px-6 py-12 text-center text-sm text-muted">
          Loading builder form...
        </div>
      }
    >
      <CreatePostForm viewer={viewer} />
    </Suspense>
  );
}
