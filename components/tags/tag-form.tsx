"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { Field, FormActions } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger,
} from "@/components/ui/dialog";
import { createTag, updateTag } from "@/lib/actions";
import { toast, toastFailed } from "@/lib/toast";
import { Loader2, Plus, Pencil } from "lucide-react";

interface TagData { id: string; name: string; color: string; note: string | null }

function TagFields({ tag, onDone }: { tag?: TagData; onDone: () => void }) {
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState(tag?.name ?? "");
  const [color, setColor] = useState(tag?.color ?? "#0ea5e9");
  const [note, setNote] = useState(tag?.note ?? "");
  const [error, setError] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    setError("");

    startTransition(async () => {
      try {
        const taken = tag
          ? !(await updateTag(tag.id, { name: clean, color, note: note.trim() || null }))
          : (await createTag({ name: clean, color, note: note.trim() || undefined })).existed;
        if (taken) { setError("You already have a tag with this name."); return; }
        toast({ title: tag ? "Tag updated" : "Tag added", description: clean, variant: "success" });
        onDone();
      } catch {
        toastFailed("save the tag");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2 space-y-4">
      <Field label="Name" htmlFor="tagname">
        <Input
          id="tagname" placeholder="Goa trip" value={name} maxLength={60} aria-invalid={!!error} aria-describedby="tagname-error"
          pattern=".*\S.*" title="Give the tag a name" onChange={(e) => { setName(e.target.value); setError(""); }} required autoFocus
        />
        <p id="tagname-error" role="alert" className="text-sm text-red-600 empty:hidden">{error}</p>
      </Field>

      <div className="space-y-2">
        <p className="text-sm font-medium text-gray-700">Colour</p>
        <ColorPicker value={color} onChange={setColor} />
      </div>

      <Field label="Note" htmlFor="tagnote" optional>
        <Textarea id="tagnote" placeholder="Budget ₹15,000" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
      </Field>

      <FormActions>
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 size={15} className="animate-spin" />}
          {tag ? "Save changes" : "Add tag"}
        </Button>
      </FormActions>
    </form>
  );
}

export function TagForm({ tag, trigger }: { tag?: TagData; trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger ?? <Button><Plus size={16} /> New tag</Button>}</DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{tag ? "Edit tag" : "New tag"}</DialogTitle>
          <DialogDescription className="sr-only">Name, colour and note.</DialogDescription>
        </DialogHeader>
        <TagFields tag={tag} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function EditTagButton({ tag }: { tag: TagData }) {
  return (
    <TagForm
      tag={tag}
      trigger={
        <Button variant="ghost" size="icon" aria-label={`Edit ${tag.name}`} className="h-9 w-9 text-gray-500 hover:text-indigo-600">
          <Pencil size={15} />
        </Button>
      }
    />
  );
}
