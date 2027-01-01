"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteTag } from "@/lib/actions";
import { toast, toastFailed } from "@/lib/toast";
import { Trash2 } from "lucide-react";

export function DeleteTagButton({ tag }: { tag: { id: string; name: string } }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      try {
        await deleteTag(tag.id);
        setOpen(false);
        toast({ title: "Tag deleted", variant: "info" });
      } catch {
        toastFailed("delete the tag");
      }
    });
  }

  return (
    <>
      <Button
        variant="ghost" size="icon" aria-label={`Delete ${tag.name}`}
        className="h-9 w-9 text-gray-500 hover:text-red-600" onClick={() => setOpen(true)}
      >
        <Trash2 size={15} />
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Delete ${tag.name}?`}
        description="Your expenses stay, they just lose this tag. You can't undo this."
        confirmLabel="Delete"
        onConfirm={handleConfirm}
        isPending={isPending}
      />
    </>
  );
}
