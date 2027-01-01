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
      <Header title="Settings" description="Categories and bank SMS" />

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Categories</CardTitle>
        </CardHeader>
        <CardContent>
          <CategoryManager categories={categories} />
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="text-sm">Read payments from bank SMS</CardTitle>
          <p className="text-sm text-gray-600">
            Your phone sends bank SMS here, and each payment waits in the bell until you log it.
          </p>
        </CardHeader>
        <CardContent>
          <CaptureSetup url={`${proto}://${host}/api/capture`} {...capture} />
        </CardContent>
      </Card>
    </div>
  );
}
