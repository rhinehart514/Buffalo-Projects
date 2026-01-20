"use client";

import { useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Textarea, Button } from "@/components/ui";
import { Maximize2, Minimize2, Info, Lightbulb } from "lucide-react";
import type { CanvasBlock } from "@/types";
import { BMC_BLOCKS, LEAN_CANVAS_BLOCKS } from "@/types";

interface CanvasData {
  [blockId: string]: string;
}

interface CanvasEditorProps {
  type: "bmc" | "lean" | "custom";
  blocks?: CanvasBlock[];
  data: CanvasData;
  onChange: (data: CanvasData) => void;
  readOnly?: boolean;
  className?: string;
}

export function CanvasEditor({
  type,
  blocks: customBlocks,
  data,
  onChange,
  readOnly = false,
  className,
}: CanvasEditorProps) {
  const [expandedBlock, setExpandedBlock] = useState<string | null>(null);
  const [showTooltip, setShowTooltip] = useState<string | null>(null);

  const blocks =
    customBlocks || (type === "bmc" ? BMC_BLOCKS : LEAN_CANVAS_BLOCKS);

  const handleBlockChange = useCallback(
    (blockId: string, value: string) => {
      onChange({ ...data, [blockId]: value });
    },
    [data, onChange],
  );

  const toggleExpand = (blockId: string) => {
    setExpandedBlock(expandedBlock === blockId ? null : blockId);
  };

  // BMC Layout
  if (type === "bmc") {
    return (
      <div className={cn("w-full", className)}>
        <div className="grid grid-cols-5 gap-2 auto-rows-fr">
          {/* Row 1 & 2: Top blocks */}
          <div className="row-span-2">
            <CanvasBlock
              block={blocks.find((b) => b.id === "key_partners")!}
              value={data["key_partners"] || ""}
              onChange={(v) => handleBlockChange("key_partners", v)}
              isExpanded={expandedBlock === "key_partners"}
              onToggleExpand={() => toggleExpand("key_partners")}
              showTooltip={showTooltip === "key_partners"}
              onTooltipToggle={(show) =>
                setShowTooltip(show ? "key_partners" : null)
              }
              readOnly={readOnly}
              className="h-full"
            />
          </div>

          <div className="flex flex-col gap-2">
            <CanvasBlock
              block={blocks.find((b) => b.id === "key_activities")!}
              value={data["key_activities"] || ""}
              onChange={(v) => handleBlockChange("key_activities", v)}
              isExpanded={expandedBlock === "key_activities"}
              onToggleExpand={() => toggleExpand("key_activities")}
              showTooltip={showTooltip === "key_activities"}
              onTooltipToggle={(show) =>
                setShowTooltip(show ? "key_activities" : null)
              }
              readOnly={readOnly}
            />
            <CanvasBlock
              block={blocks.find((b) => b.id === "key_resources")!}
              value={data["key_resources"] || ""}
              onChange={(v) => handleBlockChange("key_resources", v)}
              isExpanded={expandedBlock === "key_resources"}
              onToggleExpand={() => toggleExpand("key_resources")}
              showTooltip={showTooltip === "key_resources"}
              onTooltipToggle={(show) =>
                setShowTooltip(show ? "key_resources" : null)
              }
              readOnly={readOnly}
            />
          </div>

          <div className="row-span-2">
            <CanvasBlock
              block={blocks.find((b) => b.id === "value_propositions")!}
              value={data["value_propositions"] || ""}
              onChange={(v) => handleBlockChange("value_propositions", v)}
              isExpanded={expandedBlock === "value_propositions"}
              onToggleExpand={() => toggleExpand("value_propositions")}
              showTooltip={showTooltip === "value_propositions"}
              onTooltipToggle={(show) =>
                setShowTooltip(show ? "value_propositions" : null)
              }
              readOnly={readOnly}
              className="h-full"
            />
          </div>

          <div className="flex flex-col gap-2">
            <CanvasBlock
              block={blocks.find((b) => b.id === "customer_relationships")!}
              value={data["customer_relationships"] || ""}
              onChange={(v) => handleBlockChange("customer_relationships", v)}
              isExpanded={expandedBlock === "customer_relationships"}
              onToggleExpand={() => toggleExpand("customer_relationships")}
              showTooltip={showTooltip === "customer_relationships"}
              onTooltipToggle={(show) =>
                setShowTooltip(show ? "customer_relationships" : null)
              }
              readOnly={readOnly}
            />
            <CanvasBlock
              block={blocks.find((b) => b.id === "channels")!}
              value={data["channels"] || ""}
              onChange={(v) => handleBlockChange("channels", v)}
              isExpanded={expandedBlock === "channels"}
              onToggleExpand={() => toggleExpand("channels")}
              showTooltip={showTooltip === "channels"}
              onTooltipToggle={(show) =>
                setShowTooltip(show ? "channels" : null)
              }
              readOnly={readOnly}
            />
          </div>

          <div className="row-span-2">
            <CanvasBlock
              block={blocks.find((b) => b.id === "customer_segments")!}
              value={data["customer_segments"] || ""}
              onChange={(v) => handleBlockChange("customer_segments", v)}
              isExpanded={expandedBlock === "customer_segments"}
              onToggleExpand={() => toggleExpand("customer_segments")}
              showTooltip={showTooltip === "customer_segments"}
              onTooltipToggle={(show) =>
                setShowTooltip(show ? "customer_segments" : null)
              }
              readOnly={readOnly}
              className="h-full"
            />
          </div>

          {/* Row 3: Bottom blocks */}
          <div className="col-span-2">
            <CanvasBlock
              block={blocks.find((b) => b.id === "cost_structure")!}
              value={data["cost_structure"] || ""}
              onChange={(v) => handleBlockChange("cost_structure", v)}
              isExpanded={expandedBlock === "cost_structure"}
              onToggleExpand={() => toggleExpand("cost_structure")}
              showTooltip={showTooltip === "cost_structure"}
              onTooltipToggle={(show) =>
                setShowTooltip(show ? "cost_structure" : null)
              }
              readOnly={readOnly}
            />
          </div>

          <div className="col-span-3">
            <CanvasBlock
              block={blocks.find((b) => b.id === "revenue_streams")!}
              value={data["revenue_streams"] || ""}
              onChange={(v) => handleBlockChange("revenue_streams", v)}
              isExpanded={expandedBlock === "revenue_streams"}
              onToggleExpand={() => toggleExpand("revenue_streams")}
              showTooltip={showTooltip === "revenue_streams"}
              onTooltipToggle={(show) =>
                setShowTooltip(show ? "revenue_streams" : null)
              }
              readOnly={readOnly}
            />
          </div>
        </div>

        {/* Expanded Block Modal */}
        {expandedBlock && (
          <ExpandedBlockModal
            block={blocks.find((b) => b.id === expandedBlock)!}
            value={data[expandedBlock] || ""}
            onChange={(v) => handleBlockChange(expandedBlock, v)}
            onClose={() => setExpandedBlock(null)}
            readOnly={readOnly}
          />
        )}
      </div>
    );
  }

  // Default grid layout for Lean Canvas and custom
  return (
    <div className={cn("w-full", className)}>
      <div className="grid grid-cols-5 gap-2">
        {blocks.map((block) => (
          <div
            key={block.id}
            style={{
              gridColumn: block.gridPosition.colSpan
                ? `span ${block.gridPosition.colSpan}`
                : undefined,
              gridRow: block.gridPosition.rowSpan
                ? `span ${block.gridPosition.rowSpan}`
                : undefined,
            }}
          >
            <CanvasBlock
              block={block}
              value={data[block.id] || ""}
              onChange={(v) => handleBlockChange(block.id, v)}
              isExpanded={expandedBlock === block.id}
              onToggleExpand={() => toggleExpand(block.id)}
              showTooltip={showTooltip === block.id}
              onTooltipToggle={(show) => setShowTooltip(show ? block.id : null)}
              readOnly={readOnly}
            />
          </div>
        ))}
      </div>

      {expandedBlock && (
        <ExpandedBlockModal
          block={blocks.find((b) => b.id === expandedBlock)!}
          value={data[expandedBlock] || ""}
          onChange={(v) => handleBlockChange(expandedBlock, v)}
          onClose={() => setExpandedBlock(null)}
          readOnly={readOnly}
        />
      )}
    </div>
  );
}

interface CanvasBlockProps {
  block: CanvasBlock;
  value: string;
  onChange: (value: string) => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  showTooltip: boolean;
  onTooltipToggle: (show: boolean) => void;
  readOnly?: boolean;
  className?: string;
}

function CanvasBlock({
  block,
  value,
  onChange,
  isExpanded,
  onToggleExpand,
  showTooltip,
  onTooltipToggle,
  readOnly = false,
  className,
}: CanvasBlockProps) {
  return (
    <div
      className={cn(
        "relative rounded-lg border border-gray-200 overflow-hidden transition-all min-h-[140px]",
        className,
      )}
      style={{ backgroundColor: block.color || "#ffffff" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-200/50 bg-white/50">
        <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
          {block.label}
        </h4>
        <div className="flex items-center gap-1">
          {block.tooltip && (
            <button
              onMouseEnter={() => onTooltipToggle(true)}
              onMouseLeave={() => onTooltipToggle(false)}
              className="p-1 hover:bg-white/50 rounded"
            >
              <Info className="w-3.5 h-3.5 text-gray-400" />
            </button>
          )}
          <button
            onClick={onToggleExpand}
            className="p-1 hover:bg-white/50 rounded"
          >
            {isExpanded ? (
              <Minimize2 className="w-3.5 h-3.5 text-gray-400" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-gray-400" />
            )}
          </button>
        </div>
      </div>

      {/* Tooltip */}
      {showTooltip && block.tooltip && (
        <div className="absolute z-10 top-10 left-2 right-2 p-2 bg-gray-900 text-white text-xs rounded-md shadow-lg">
          <div className="flex items-start gap-2">
            <Lightbulb className="w-3.5 h-3.5 flex-shrink-0 mt-0.5 text-yellow-400" />
            <p>{block.tooltip}</p>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="p-2">
        {block.description && (
          <p className="text-xs text-gray-500 mb-2 italic">
            {block.description}
          </p>
        )}
        <Textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={`Enter ${block.label.toLowerCase()}...`}
          className="min-h-[80px] text-sm bg-transparent border-0 resize-none focus:ring-0 p-0"
          disabled={readOnly}
        />
      </div>
    </div>
  );
}

interface ExpandedBlockModalProps {
  block: CanvasBlock;
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
  readOnly?: boolean;
}

function ExpandedBlockModal({
  block,
  value,
  onChange,
  onClose,
  readOnly = false,
}: ExpandedBlockModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div
        className="relative w-full max-w-2xl mx-4 rounded-xl shadow-xl overflow-hidden"
        style={{ backgroundColor: block.color || "#ffffff" }}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200/50 bg-white/80">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">
              {block.label}
            </h3>
            {block.description && (
              <p className="text-sm text-gray-500 mt-0.5">
                {block.description}
              </p>
            )}
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose}>
            <Minimize2 className="w-4 h-4" />
          </Button>
        </div>

        {block.tooltip && (
          <div className="px-6 py-3 bg-blue-50 border-b border-blue-100">
            <div className="flex items-start gap-2">
              <Lightbulb className="w-4 h-4 flex-shrink-0 mt-0.5 text-blue-600" />
              <p className="text-sm text-blue-700">{block.tooltip}</p>
            </div>
          </div>
        )}

        <div className="p-6">
          <Textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={`Enter ${block.label.toLowerCase()}...`}
            className="min-h-[300px] text-base"
            disabled={readOnly}
          />
        </div>

        <div className="px-6 py-4 bg-white/80 border-t border-gray-200/50 flex justify-end">
          <Button onClick={onClose}>Done</Button>
        </div>
      </div>
    </div>
  );
}
