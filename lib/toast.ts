export type ToastVariant = "success" | "error" | "info";

export interface ToastPayload {
  id: string;
  title: string;
  description?: string;
  variant?: ToastVariant;
}

type Subscriber = (t: ToastPayload) => void;

const subs = new Set<Subscriber>();

export function toast(data: Omit<ToastPayload, "id">) {
  const id = Math.random().toString(36).slice(2, 9);
  subs.forEach((fn) => fn({ ...data, id }));
}

/** For a save or delete that didn't reach the server. */
export function toastFailed(action = "save that") {
  toast({ title: `Couldn't ${action}`, description: "Check your connection and try again.", variant: "error" });
}

export function subscribeToast(fn: Subscriber) {
  subs.add(fn);
  return () => { subs.delete(fn); };
}
