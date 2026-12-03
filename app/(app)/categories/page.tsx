import { loadCategoriesWithCounts } from "@/lib/categories";
import { loadAllCategoryEntries } from "@/lib/entries";
import { getCategoryOptions } from "@/actions/categories";
import CategoriesScreen from "@/components/categories-screen";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const [categories, entries, options] = await Promise.all([
    loadCategoriesWithCounts(),
    loadAllCategoryEntries(),
    getCategoryOptions(),
  ]);

  return <CategoriesScreen categories={categories} entries={entries} subcategories={options.subcategories} />;
}
