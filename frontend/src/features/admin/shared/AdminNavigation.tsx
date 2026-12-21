"use client";

import { createContext } from "react";

export const CommentsEnabled = createContext(false);

export default function AdminNavigation({commentsEnabled,children}:{commentsEnabled:boolean;children:React.ReactNode}) {
  return <CommentsEnabled value={commentsEnabled}>{children}</CommentsEnabled>;
}
