import { signInOrRegister } from "@/lib/auth-handler";

export function POST(request: Request) {
  return signInOrRegister(request, false);
}
