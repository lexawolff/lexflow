"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  CAPTCHA_FIELD,
  getCaptchaSiteKey,
} from "../lib/captcha";

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: Record<string, unknown>,
  ) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

// Carregado direto da Cloudflare: cópia ou cache próprio quebram o Turnstile.
const SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }

  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");

      script.src = SCRIPT_URL;
      script.async = true;
      script.defer = true;

      script.onload = () => {
        if (window.turnstile) {
          resolve(window.turnstile);
        } else {
          scriptPromise = null;
          reject(new Error("Turnstile indisponível."));
        }
      };

      script.onerror = () => {
        scriptPromise = null;
        script.remove();
        reject(new Error("Turnstile indisponível."));
      };

      document.head.appendChild(script);
    });
  }

  return scriptPromise;
}

/*
 * Verificação contra robôs dentro de um formulário. O token vai num campo
 * oculto e vale para um único pedido ao Supabase: a cada envio do
 * formulário, a verificação gera outro. Sem a chave configurada, não
 * aparece.
 */
export function CaptchaField() {
  const siteKey = getCaptchaSiteKey();
  const containerRef = useRef<HTMLDivElement>(null);
  const [token, setToken] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    const form = container?.closest("form");

    if (!siteKey || !container) {
      return;
    }

    let widgetId: string | null = null;
    let active = true;

    loadTurnstile()
      .then((turnstile) => {
        if (!active) {
          return;
        }

        widgetId = turnstile.render(container, {
          sitekey: siteKey,
          language: "pt-br",
          // Segue o tema do LexFlow (classe "dark"), não o do sistema.
          theme: document.documentElement.classList.contains("dark")
            ? "dark"
            : "light",
          size: "flexible",
          callback: (value: string) => {
            setToken(value);
            setFailed(false);
          },
          "expired-callback": () => setToken(""),
          "error-callback": () => {
            setToken("");
            setFailed(true);
          },
        });
      })
      .catch(() => {
        if (active) {
          setFailed(true);
        }
      });

    // O formulário já leu o token ao ser enviado: depois disso, gera outro.
    function renewAfterSubmit() {
      window.setTimeout(() => {
        if (active && widgetId && window.turnstile) {
          window.turnstile.reset(widgetId);
          setToken("");
        }
      }, 0);
    }

    form?.addEventListener("submit", renewAfterSubmit);

    return () => {
      active = false;
      form?.removeEventListener("submit", renewAfterSubmit);

      if (widgetId && window.turnstile) {
        window.turnstile.remove(widgetId);
      }
    };
  }, [siteKey]);

  if (!siteKey) {
    return null;
  }

  return (
    <div>
      <div
        ref={containerRef}
        className="min-h-[65px]"
      />

      <input
        type="hidden"
        name={CAPTCHA_FIELD}
        value={token}
        readOnly
      />

      {failed ? (
        <p
          role="alert"
          className="mt-2 text-xs text-red-700 dark:text-red-300"
        >
          A verificação de segurança não carregou. Confira a conexão e
          recarregue a página.
        </p>
      ) : null}
    </div>
  );
}
