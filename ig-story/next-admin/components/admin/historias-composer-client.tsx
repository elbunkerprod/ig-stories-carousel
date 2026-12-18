"use client";

import { createElement, useEffect, useRef } from "react";

const SCRIPT_ID = "ig-story-composer-module";

export function HistoriasComposerClient() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!document.getElementById(SCRIPT_ID)) {
      const script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.type = "module";
      script.src = "/ig-story/ig-story.js";
      document.head.appendChild(script);
    }

    // Importar y aplicar configuración pendiente del calendario
    import('/ig-calendar/ig-calendar.js').then(({ aplicarPendiente }) => {
      const composer = hostRef.current?.querySelector("ig-story-composer");
      if (composer) {
        aplicarPendiente(composer);
      }
    });

    const composer = hostRef.current?.querySelector("ig-story-composer");
    const onExport = () => {
      document.cookie = "bunker_historias_flash=1; path=/; max-age=60; SameSite=Lax";
    };

    composer?.addEventListener("story:export", onExport);
    return () => composer?.removeEventListener("story:export", onExport);
  }, []);

  return createElement(
    "div",
    { ref: hostRef },
    createElement("ig-story-composer", {
      brand: "El Búnker",
      headline: "Nuestra música,\nen todas partes.",
      subline:
        "Descubrí canciones producidas en El Bunker y escuchalas en Spotify.",
      cta: "Escuchar en Spotify",
      footer: "@elbunkerprod",
      web: "www.elbunker.com.ar",
      promo: "false",
      promotext: "3x2",
      linkarrow: "false",
      imagezoom: "100",
      imagebw: "false",
      template: "editorial",
      theme: "dark",
      ratio: "9:16",
      payment: "true",
      paymenttext: "Pago seguro con MercadoPago",
      paymenturl: "https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=YOUR_PREFERENCE_ID",
    }),
  );
}
