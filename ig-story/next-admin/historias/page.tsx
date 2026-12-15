import type { Metadata } from "next";
import { cookies } from "next/headers";

import { AdminHeaderClient } from "@/components/admin/admin-header-client";
import { FormMessage } from "@/components/ui/form-message";
import { HistoriasComposerClient } from "@/components/admin/historias-composer-client";
import { requireNeonAdmin } from "@/lib/auth/session-neon";

export const metadata: Metadata = {
  title: "Historias",
};

export const instant = false;

export default async function HistoriasPage() {
  await requireNeonAdmin();

  const cookieStore = await cookies();
  const saved = cookieStore.get("bunker_historias_flash")?.value === "1";

  return (
    <>
      <AdminHeaderClient current="historias" />

      <main className="mx-auto w-full max-w-5xl px-6 py-6 sm:py-16">
        <p className="text-xs font-medium tracking-[0.3em] text-bunker-light uppercase">
          Herramientas
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-bunker-white">
          Generador de historias
        </h1>
        <p className="mt-2 text-sm text-bunker-light">
          Compositor 9:16 para Instagram: imagen, textos y exportación PNG.
        </p>

        <div className="mt-8">
          <section className="rounded-surface border border-bunker-mid bg-bunker-dark p-5 sm:p-6">
            {saved ? (
              <div className="mb-5">
                <FormMessage
                  state={{
                    status: "success",
                    message: "Historia exportada correctamente.",
                  }}
                />
              </div>
            ) : null}
            <HistoriasComposerClient />
          </section>
        </div>
      </main>
    </>
  );
}
