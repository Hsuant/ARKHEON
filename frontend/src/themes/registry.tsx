"use client";

import dynamic from "next/dynamic";
import { designs } from "../contracts/theme";
import type { HomeIssue } from "../contracts/home";
import { useAppearance } from "../features/appearance/Experience";
import "../shared/home-navigation.css";

const templates = {
  journal:dynamic(()=>import("../features/home/Journal")),
  stack:dynamic(()=>import("./minimal/Home")),
};

export default function ThemeHome({issue}:{issue:HomeIssue}) {
  const {config} = useAppearance();
  const Template = templates[designs[config.design ?? "journal"].home];
  return <Template issue={issue}/>;
}
