import { headers } from "next/headers";
import { getCategories } from "@/lib/actions";
import { getCaptureStatus } from "@/lib/capture-actions";
import { CaptureSetup } from "@/components/settings/capture-setup";
import { Header } from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CategoryManager } from "@/components/categories/category-manager";

export default async function SettingsPage() {
  const [categories, capture, h] = await Promise.all([getCategories(), getCaptureStatus(), headers()]);
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto")?.split(",")[0] ?? "http";

  return (
    <div>
      <Header title="Settings" description="Manage categories and app preferences" />

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Expense Categories</CardTitle>
          <p className="text-xs text-gray-400">
            Add your own or remove ones you don't use. Categories help organise expenses in reports.
          </p>
        </CardHeader>
        <CardContent>
          <CategoryManager categories={categories} />
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="text-sm">Automatic capture</CardTitle>
          <p className="text-xs text-gray-400">
            Log payments made in any app. Your phone forwards bank SMS here, and you confirm each one.
          </p>
        </CardHeader>
        <CardContent>
          <CaptureSetup url={`${proto}://${host}/api/capture`} {...capture} />
        </CardContent>
      </Card>
    </div>
  );
}
