import { ProfileWorkspace } from "@/lib/exam-pilot/profile-workspace";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";

import "./globals.css";

export const metadata: Metadata = {
  title: "ExamPilot — Intelligent Exam Preparation",
  description:
    "Evidence-grounded academic preparation, adaptive study planning and personalized active learning.",
};

export default function RootLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "Arial, Helvetica, sans-serif",
        }}
      >
        <TooltipProvider>
          <ProfileWorkspace>{children}</ProfileWorkspace>
        </TooltipProvider>
      </body>
    </html>
  );
}