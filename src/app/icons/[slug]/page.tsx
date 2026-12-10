"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { IconDownloadStudio } from "@/components/IconDownloadStudio";

export default function IconDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = decodeURIComponent(params.slug || "");

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/icons"
          className="ic-inset ic-text-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold hover:border-indigo-500 hover:text-indigo-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Icons Library
        </Link>
      </div>
      <IconDownloadStudio slug={slug} />
    </div>
  );
}
