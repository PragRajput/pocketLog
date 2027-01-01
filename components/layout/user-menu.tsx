"use client";

import { SignOutButton } from "./sign-out-button";

interface Props {
  name?: string | null;
  email?: string | null;
}

export function UserMenu({ name, email }: Props) {
  const initials = (name ?? email ?? "U")
    .split(" ")
    .map(w => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg">
      <div className="h-7 w-7 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 text-xs font-bold flex-shrink-0">
        {initials}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-gray-800 truncate">{name ?? email}</p>
        {name && <p className="text-[11px] text-gray-600 truncate">{email}</p>}
      </div>
      <SignOutButton
        className="-mr-1 rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-red-600"
        iconClassName="h-4 w-4"
      />
    </div>
  );
}
