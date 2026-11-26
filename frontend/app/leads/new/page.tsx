import NewLeadClient from "./new-lead-client";

/** Entrée serveur : `/leads/new` reste distinct de `/leads/[id]` pour le build (Next 15). */
export default function NewLeadPage() {
  return <NewLeadClient />;
}
