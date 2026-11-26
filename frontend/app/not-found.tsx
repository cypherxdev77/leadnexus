import Link from "next/link";
import { T } from "@/lib/theme";

/**
 * Page 404 explicite : prerender stable et cohérente avec le thème (évite le fallback interne fragile).
 */
export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6">
      <p className="text-sm font-medium" style={{ color: T.t3 }}>
        404
      </p>
      <h1 className="text-2xl font-semibold" style={{ color: T.t1 }}>
        Page introuvable
      </h1>
      <p className="max-w-md text-center text-sm" style={{ color: T.t2 }}>
        Cette adresse ne correspond à aucune page du tableau de bord.
      </p>
      <Link
        href="/"
        className="rounded-lg px-4 py-2 text-sm font-medium transition-opacity hover:opacity-90"
        style={{
          background: T.accDim,
          color: T.accBright,
          border: `1px solid ${T.b2}`,
        }}
      >
        Retour à l’accueil
      </Link>
    </div>
  );
}
