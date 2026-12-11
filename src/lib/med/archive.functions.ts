import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { archiveInput, packArchive, mergeResultSchema } from "./archive";

export const adminArchiveQuery = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: admin, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (error) throw new Error("Não foi possível verificar o acesso administrativo.");
  if (!admin) return { authorized: false as const, secret: "", datasets: [] };
  const [settings, datasets] = await Promise.all([
    context.supabase.from("archive_settings").select("identity_secret").eq("id", true).single(),
    context.supabase.from("archived_datasets").select("id,dataset_key,kind,title,updated_at").order("updated_at", { ascending: false }).limit(500),
  ]);
  if (settings.error || datasets.error) throw new Error("Não foi possível carregar o arquivo permanente.");
  return { authorized: true as const, secret: settings.data.identity_secret, datasets: datasets.data };
});

export const readArchive = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() }).strict()).handler(async ({ data, context }) => {
  const result = await context.supabase.from("archived_datasets").select("id,dataset_key,kind,title,items,updated_at").eq("id", data.id).single();
  if (result.error) throw new Error("Arquivo indisponível ou acesso não autorizado.");
  return result.data;
});

export const saveArchive = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(archiveInput).handler(async ({ data, context }) => {
  const packed = packArchive(data);
  const result = await context.supabase.rpc("merge_archived_dataset", { p_key: packed.key, p_kind: packed.kind, p_title: packed.title, p_items: JSON.parse(JSON.stringify(packed.items)) });
  if (result.error) throw new Error("Não foi possível salvar. Verifique seu acesso administrativo e tente novamente.");
  return mergeResultSchema.parse(result.data);
});