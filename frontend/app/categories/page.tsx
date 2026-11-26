import CategoriesView from "./categories-view";

/** Entrée serveur : évite des erreurs intermittentes de résolution de module lors du build (Next 15). */
export default function CategoriesPage() {
  return <CategoriesView />;
}
