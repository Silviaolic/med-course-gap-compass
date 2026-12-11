import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { LogIn, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const accountQuery = { queryKey: ["account-user"], queryFn: async () => (await supabase.auth.getUser()).data.user };

export function AccountAccess() {
  const { data: user } = useQuery(accountQuery);
  const cache = useQueryClient();
  const navigate = useNavigate();
  async function signOut() {
    await cache.cancelQueries();
    cache.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }
  return user ? <Button variant="ghost" size="sm" onClick={signOut}><LogOut />Sair</Button> : <Button variant="ghost" size="sm" asChild><Link to="/auth"><LogIn />Entrar</Link></Button>;
}