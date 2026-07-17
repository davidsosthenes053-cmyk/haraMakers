import { useState } from "react";
import Sources from "./Sources";
import WasteTypes from "./WasteTypes";
import Batches from "./Batches";
import MaterialsHistory from "./MaterialsHistory";

const tabs = [
  { key: "sources", label: "Sources" },
  { key: "waste_types", label: "Waste Types" },
  { key: "batches", label: "Batches" },
  { key: "history", label: "History" },
];

export default function Materials({ profile }) {
  const [tab, setTab] = useState("sources");

  return (
    <div>
      <h1 className="text-xl font-semibold text-ink mb-1">Materials</h1>
      <p className="text-ink-soft mb-6">Track sources, waste types, and incoming batches.</p>

      <div className="flex gap-1 mb-6 border-b border-gray-100">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition ${
              tab === t.key ? "border-brand text-brand" : "border-transparent text-ink-soft hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "sources" && <Sources profile={profile} />}
      {tab === "waste_types" && <WasteTypes profile={profile} />}
      {tab === "batches" && <Batches profile={profile} />}
      {tab === "history" && <MaterialsHistory />}
    </div>
  );
}