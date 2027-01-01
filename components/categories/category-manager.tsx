"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { ColorLabel } from "@/components/ui/color-label";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { addCategory, deleteCategory } from "@/lib/actions";
import { toast, toastFailed } from "@/lib/toast";
import { Loader2, Plus, X } from "lucide-react";

interface Category { id: string; name: string; color: string; isDefault: boolean }

export function CategoryManager({ categories }: { categories: Category[] }) {
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("#22c55e");
  const [adding, startAdding] = useTransition();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, startDeleting] = useTransition();

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    startAdding(async () => {
      try {
        const { name: taken, existed } = await addCategory({ name, color: newColor });
        if (existed) {
          toast({ title: `You already have ${taken}`, description: "Pick a different name.", variant: "error" });
          return;
        }
        toast({ title: "Category added", description: name, variant: "success" });
        setNewName("");
      } catch {
        toastFailed("add the category");
      }
    });
  }

  function handleDelete() {
    if (!deleteId) return;
    startDeleting(async () => {
      try {
        await deleteCategory(deleteId);
        toast({ title: "Category deleted", variant: "info" });
        setDeleteId(null);
      } catch {
        toastFailed("delete the category");
      }
    });
  }

  const own = categories.filter((c) => !c.isDefault);
  const defaults = categories.filter((c) => c.isDefault);
  const toDelete = categories.find(c => c.id === deleteId);

  return (
    <div className="space-y-5">
      <form onSubmit={handleAdd} className="space-y-3">
        <div className="flex items-center gap-2">
          <Input
            placeholder="New category" aria-label="New category" maxLength={40}
            value={newName}
            onChange={e => setNewName(e.target.value)}
            className="flex-1 min-w-0"
          />
          <Button type="submit" disabled={adding || !newName.trim()} className="flex-shrink-0">
            {adding ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            Add
          </Button>
        </div>
        <ColorPicker value={newColor} onChange={setNewColor} />
      </form>

      <section aria-labelledby="own-categories">
        <h3 id="own-categories" className="mb-2 text-sm font-medium text-gray-900">Yours</h3>
        {own.length === 0 && <p className="text-sm text-gray-600">None yet. Add one above if the list below doesn&apos;t cover it.</p>}
        <ul className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 lg:grid-cols-3">
          {own.map((cat) => (
            <li key={cat.id} className="flex items-center justify-between gap-1 rounded-lg border border-gray-200 py-1 pl-3 pr-1">
              <span className="min-w-0 text-sm text-gray-800"><ColorLabel wrap color={cat.color}>{cat.name}</ColorLabel></span>
              <button
                type="button" onClick={() => setDeleteId(cat.id)} aria-label={`Delete ${cat.name}`}
                className="flex-shrink-0 rounded-md p-2.5 text-gray-500 md:p-2 transition-colors hover:bg-red-50 hover:text-red-600"
              >
                <X size={15} />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="default-categories">
        <h3 id="default-categories" className="text-sm font-medium text-gray-900">Included</h3>
        <p className="mb-2 text-sm text-gray-600">Everyone has these, so they can&apos;t be deleted.</p>
        <ul className="grid grid-cols-1 gap-x-4 gap-y-2 min-[360px]:grid-cols-2 lg:grid-cols-4">
          {defaults.map((cat) => (
            <li key={cat.id} className="min-w-0 py-0.5 text-sm text-gray-800"><ColorLabel wrap color={cat.color}>{cat.name}</ColorLabel></li>
          ))}
        </ul>
      </section>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={open => !open && setDeleteId(null)}
        title={`Delete ${toDelete?.name ?? "category"}?`}
        description="Expenses in it stay, but without a category. You can't undo this."
        confirmLabel="Delete"
        onConfirm={handleDelete}
        isPending={deleting}
      />
    </div>
  );
}
