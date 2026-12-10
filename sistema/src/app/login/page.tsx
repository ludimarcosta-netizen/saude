import { Card } from "@/components/Shell";
import { FormLogin } from "./FormLogin";
export default function Login() {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <Card className="w-full max-w-sm">
        <h1 className="mb-5 text-[28px] font-semibold">Entrar</h1>
        <FormLogin />
      </Card>
    </main>
  );
}
