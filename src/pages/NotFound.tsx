import { Link } from "react-router-dom";
import { BrandMark } from "@/components/Sidebar";
import { Button } from "@/components/ui/button";

const NotFound = () => (
  <main className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
    <BrandMark className="h-16 w-16" />
    <h1 className="mt-6 text-3xl font-semibold tracking-tight">Página não encontrada</h1>
    <p className="mt-2 text-muted-foreground">O endereço pode ter mudado ou sido digitado errado.</p>
    <Button asChild className="mt-6">
      <Link to="/pdv">Ir para o PDV</Link>
    </Button>
  </main>
);

export default NotFound;
