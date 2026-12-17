"use client";

import { useActionState, useState } from "react";
import { Aviso, Boton } from "@/components/ui";
import type { Resultado } from "@/lib/acciones";
import { quitarFoto, subirFoto } from "./acciones";

/** Reduce la foto en el propio celular (lado mayor 1600 px, JPEG) antes de subirla. */
async function reducir(archivo: File): Promise<File> {
  const img = await createImageBitmap(archivo);
  const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(img.width * escala);
  lienzo.height = Math.round(img.height * escala);
  lienzo.getContext("2d")!.drawImage(img, 0, 0, lienzo.width, lienzo.height);
  const blob = await new Promise<Blob>((ok) => lienzo.toBlob((b) => ok(b!), "image/jpeg", 0.85));
  return new File([blob], "foto.jpg", { type: "image/jpeg" });
}

export function FotoEjercicio({
  id, numero, url, fuente,
}: { id: string; numero: 1 | 2; url: string | null; fuente: string | null }) {
  const [estado, enviarSubida, subiendo] = useActionState<Resultado, FormData>(subirFoto, {});
  const [estadoQuitar, enviarQuitar, quitando] = useActionState<Resultado, FormData>(quitarFoto, {});
  const [ejemplo, setEjemplo] = useState(false);

  async function alEnviar(fd: FormData) {
    const f = fd.get("foto");
    if (f instanceof File && f.size > 0) fd.set("foto", await reducir(f));
    enviarSubida(fd);
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-white/10 p-3">
      <p className="text-sm font-medium">Foto {numero}{numero === 2 ? " (opcional)" : ""}</p>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`Foto ${numero} del ejercicio`} className="max-h-72 w-full rounded-lg object-contain bg-white/5" />
      ) : (
        <p className="rounded-lg border border-dashed border-white/15 py-6 text-center text-xs text-white/40">Sin foto</p>
      )}
      {fuente ? <p className="text-xs text-white/50">Fuente: {fuente}</p> : null}
      <form action={alEnviar} className="flex flex-col gap-2">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="numero" value={numero} />
        <input type="file" name="foto" accept="image/jpeg,image/png,image/webp" className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-blanco" />
        <label className="flex items-center gap-2 text-xs text-white/70">
          <input type="checkbox" name="ejemplo" value="si" checked={ejemplo} onChange={(e) => setEjemplo(e.target.checked)} className="accent-verde" />
          Es una foto de ejemplo de un banco de imágenes
        </label>
        {ejemplo ? (
          <input name="fuente" placeholder="Fuente y licencia (ej. Pexels, autor, licencia Pexels)" className="rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-sm outline-none focus:border-verde" />
        ) : null}
        {estado.error ? <Aviso>{estado.error}</Aviso> : null}
        {estado.ok ? <Aviso tipo="ok">{estado.ok}</Aviso> : null}
        <Boton type="submit" variante="secundario" disabled={subiendo}>{subiendo ? "Subiendo…" : url ? "Reemplazar foto" : "Subir foto"}</Boton>
      </form>
      {url ? (
        <form action={enviarQuitar}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="numero" value={numero} />
          {estadoQuitar.error ? <Aviso>{estadoQuitar.error}</Aviso> : null}
          <button className="text-xs text-red-300" disabled={quitando}>Quitar foto</button>
        </form>
      ) : null}
    </div>
  );
}
