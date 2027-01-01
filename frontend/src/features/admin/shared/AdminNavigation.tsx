"use client";

import { createContext } from "react";

export const CommentsEnabled = createContext(false);
export const AdminName = createContext("");

export default function AdminNavigation({commentsEnabled,username,children}:{commentsEnabled:boolean;username?:string;children:React.ReactNode}) {
  return <AdminName value={username ?? ""}><CommentsEnabled value={commentsEnabled}>{children}</CommentsEnabled></AdminName>;
}
