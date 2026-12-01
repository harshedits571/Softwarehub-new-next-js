"use client";

import React, { useEffect, useState } from "react";
import { Folder } from "lucide-react";
import { useAdminDialog } from "./AdminDialogContext";

interface DriveFile {
  id: string;
  name: string;
  size: string;
  downloadUrl: string;
  parentFolder?: string;
}

interface GDriveSyncProps {
  onImportFile: (itemData: {
    Title: string;
    Description: string;
    DownloadDescription: string;
    ImageURL: string;
    DownloadLink: string;
    collection: string;
    compatibleWith: string[];
    Versions: { Name: string; Link: string }[];
  }) => void;
}

export default function GDriveSync({ onImportFile }: GDriveSyncProps) {
  const { alertDialog } = useAdminDialog();
  const [url, setUrl] = useState("");
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [importingFileId, setImportingFileId] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("softwherehub_gdrive_api_url") || "";
    setUrl(saved);
  }, []);

  const handleSaveUrl = async () => {
    localStorage.setItem("softwherehub_gdrive_api_url", url.trim());
    await alertDialog({ title: "URL saved", message: "Google Apps Script URL saved locally.", variant: "success" });
  };

  const handleFetchFiles = async () => {
    if (!url.trim()) {
      await alertDialog({ title: "URL required", message: "Please enter your Google Apps Script Web App URL first.", variant: "warning" });
      return;
    }

    setLoading(true);
    setFiles([]);

    try {
      // Use standard fetch (since Google Apps Script adds CORS header when no callback is provided)
      const res = await fetch(url.trim());
      const data = await res.json();
      if (data.success && data.files) {
        setFiles(data.files);
      } else {
        await alertDialog({ title: "Fetch failed", message: "Failed to load: " + (data.error || "Unknown error"), variant: "error" });
      }
    } catch (err: any) {
      console.error("GDrive Fetch Error:", err);
      await alertDialog({
        title: "Fetch error",
        message: "Error fetching files. Make sure the Apps Script is deployed as 'Anyone' and CORS is active.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async (file: DriveFile) => {
    setImportingFileId(file.id);
    const fileName = file.name;

    // 1. Version Match Regex
    let version = "v1.0";
    const versionMatch = fileName.match(/v?\d+(\.\d+)+/i);
    if (versionMatch) {
      version = versionMatch[0];
      if (!version.toLowerCase().startsWith("v")) version = "v" + version;
    }

    // 2. Clean Title
    let cleanTitle = fileName
      .replace(/\.[^/.]+$/, "") // strip extension (.zip)
      .replace(/aescripts/gi, "")
      .replace(/by harsh edits/gi, "")
      .replace(/by harsh/gi, "")
      .replace(/win/gi, "")
      .replace(/mac/gi, "")
      .replace(/windows/gi, "")
      .replace(/macos/gi, "")
      .replace(versionMatch ? versionMatch[0] : "", "") // strip version
      .replace(/[\._\-\+]/g, " ") // replace dots/underscores/dashes with spaces
      .replace(/\s+/g, " ")
      .trim();

    // Capitalize title
    cleanTitle = cleanTitle
      .split(" ")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

    let description = `Download ${cleanTitle} full pre-activated version. Direct cloud download.`;
    let downloadDescription = `Features a high-speed Google Drive download link for ${cleanTitle} ${version}. Clean, secure, and ready to install.`;
    let collection = "plugins";
    let compatibility = ["afterEffects"];
    let imageUrl = "";

    // 3. Query Groq AI API
    const groqApiKey = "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";
    if (groqApiKey) {
      try {
        const prompt = `
Analyze this plugin/extension name: "${cleanTitle}" (Filename: "${fileName}").
Classify it and return a JSON object with this exact structure:
{
  "collection": "plugins", "scripts", "assets", or "utilities",
  "compatibleWith": ["afterEffects", "premierePro", "photoshop", "illustrator", "davinciResolve"],
  "description": "A very short, engaging, one-sentence description under 100 characters.",
  "downloadDescription": "A longer, detailed description (2-3 sentences) describing its features for the download modal window.",
  "imageSearchKeyword": "A precise Unsplash search term for the background (e.g. 'purple gradient texture' or '3d geometric shapes')"
}
Return ONLY the raw JSON object. Do not include markdown formatting or code blocks.
`;

        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + groqApiKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "llama-3.1-8b-instant",
            messages: [
              {
                role: "system",
                content: "You are an assistant that outputs only valid JSON. Do not write any conversational text.",
              },
              { role: "user", content: prompt },
            ],
            response_format: { type: "json_object" },
            temperature: 0.1,
          }),
        });

        const result = await response.json();
        if (result.choices?.[0]?.message?.content) {
          const aiData = JSON.parse(result.choices[0].message.content);
          if (aiData) {
            description = aiData.description || description;
            downloadDescription = aiData.downloadDescription || downloadDescription;
            compatibility = aiData.compatibleWith || compatibility;
            collection = aiData.collection || collection;

            const keyword = aiData.imageSearchKeyword || "abstract";
            imageUrl = `https://images.unsplash.com/featured/600x400/?${encodeURIComponent(keyword)}`;
          }
        }
      } catch (e) {
        console.error("Groq AI failed:", e);
      }
    }

    setImportingFileId(null);

    // Pass the parsed info to main dashboard callback
    onImportFile({
      Title: cleanTitle,
      Description: description,
      DownloadDescription: downloadDescription,
      ImageURL: imageUrl,
      DownloadLink: file.downloadUrl,
      collection,
      compatibleWith: compatibility,
      Versions: [{ Name: version, Link: file.downloadUrl }],
    });
  };

  return (
    <div className="space-y-6 text-[#ededed]">
      <div>
        <h2 className="text-xl font-medium tracking-[-0.01em]">Google Drive importer</h2>
        <p className="text-[#a1a1a6] text-xs mt-1">
          Select files from Google Drive, parse metadata, and import directly to catalog
        </p>
      </div>

      <div className="bg-[#19191b] border border-white/[0.08] p-5 rounded-xl space-y-3">
        <label className="text-xs text-[#a1a1a6] font-medium block">Google Apps Script Web App URL</label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://script.google.com/macros/s/.../exec"
            className="flex-1 !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2.5 text-xs focus:!border-[#4f8df5]"
          />
          <button
            onClick={handleSaveUrl}
            className="h-9 px-4 bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] text-[#ededed] font-medium text-xs rounded-lg transition-colors shrink-0"
          >
            Save URL
          </button>
          <button
            onClick={handleFetchFiles}
            disabled={loading}
            className="h-9 px-5 bg-[#ededed] hover:bg-white text-[#141415] font-medium text-xs rounded-lg transition-colors disabled:opacity-50 shrink-0"
          >
            {loading ? "Loading..." : "Fetch files"}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-48 rounded-xl bg-[#19191b] border border-white/[0.08] skeleton-shimmer" />
      ) : (
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0f0f10] text-[#85858b] text-xs">
                  <th className="px-5 py-3 font-medium">File name</th>
                  <th className="px-5 py-3 font-medium">Size</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {files.length > 0 ? (
                  files.map((file) => (
                    <tr key={file.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-3.5 font-medium text-[#ededed]">
                        {file.name}
                        {file.parentFolder && (
                          <span className="flex items-center gap-1.5 text-[11px] font-mono text-[#85858b] mt-1">
                            <Folder className="w-3 h-3" strokeWidth={1.5} />
                            {file.parentFolder}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[#85858b] tabular-nums">{file.size}</td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => handleImport(file)}
                          disabled={importingFileId !== null}
                          className="h-7 px-3 bg-[#232325] hover:bg-[#ededed] text-[#ededed] hover:text-[#141415] border border-white/[0.08] rounded-md text-xs font-medium transition-colors disabled:opacity-50"
                        >
                          {importingFileId === file.id ? "Analyzing..." : "Import"}
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="px-5 py-12 text-center text-[#85858b]">
                      No files fetched yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
