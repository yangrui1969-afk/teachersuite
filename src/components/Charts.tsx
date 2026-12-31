import React, { useState, useRef, useMemo } from 'react';
import { ItemMetric, TestStatistics } from '../types';
import { Info, HelpCircle } from 'lucide-react';

interface ItemMapChartProps {
  metrics: ItemMetric[];
  selectedId: string | null;
  onSelectId: (id: string) => void;
}

export function ItemMapChart({ metrics, selectedId, onSelectId }: ItemMapChartProps) {
  const [hoveredItem, setHoveredItem] = useState<ItemMetric | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const containerRef = useRef<SVGSVGElement | null>(null);

  // SVG dimensions
  const width = 500;
  const height = 350;
  const padding = { top: 30, right: 30, bottom: 45, left: 55 };

  // Helper converters
  // X: Difficulty Index (0.0 = Hard, 1.0 = Easy)
  const getX = (difficulty: number) => {
    return padding.left + difficulty * (width - padding.left - padding.right);
  };
  
  // Y: Discrimination Index (-1.0 to 1.0 -> map to SVG space)
  const getY = (discrimination: number) => {
    // Top of axis is +1.0, bottom is -1.0
    const usableHeight = height - padding.top - padding.bottom;
    const ratio = (1.0 - discrimination) / 2; // -1 to 1 maps to 0 to 1
    return padding.top + ratio * usableHeight;
  };

  const handleMouseMove = (item: ItemMetric, e: React.MouseEvent<SVGCircleElement>) => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setHoveredItem(item);
      setTooltipPos({ x, y });
    }
  };

  const handleMouseLeave = () => {
    setHoveredItem(null);
  };

  return (
    <div className="bg-slate-900/90 p-6 rounded-xl border border-slate-800 shadow-xl flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h3 className="font-bold text-white text-base">Item Metric Map</h3>
          <div className="group relative">
            <HelpCircle size={16} className="text-slate-400 hover:text-white cursor-help transition-colors" />
            <div className="pointer-events-none group-hover:pointer-events-auto absolute left-0 bottom-full mb-3 w-72 bg-slate-950 border border-slate-800 text-slate-200 text-xs p-3.5 rounded-lg shadow-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-50 leading-relaxed">
              Plots test questions based on Difficulty (X-axis) and Discrimination (Y-axis). 
              <br/><b className="text-emerald-400">Top-Right:</b> Ideal questions (Easy/Moderate and highly discriminating).
              <br/><b className="text-blue-400">Top-Left:</b> Hard differentiators (Difficult but good discrimination).
              <br/><b className="text-rose-450 text-rose-400">Bottom region:</b> Low discrimination, requiring review.
            </div>
          </div>
        </div>
        <span className="text-xs text-slate-400 font-mono font-bold tracking-wider uppercase">Difficulty vs. Discrimination</span>
      </div>

      <div className="relative flex-1 min-h-[300px] flex items-center justify-center">
        <svg
          ref={containerRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible select-none"
        >
          {/* Diagnostic Quadrants Shaded Areas */}
          {/* 1. Excellent / Moderate-Easy Area (Top Right) */}
          <rect
            x={getX(0.3)}
            y={getY(1.0)}
            width={getX(1.0) - getX(0.3)}
            height={getY(0.2) - getY(1.0)}
            fill="#064e3b"
            opacity="0.3 animate-pulse-slow"
            rx="6"
          />
          {/* 2. Hard Differentiators (Top Left) */}
          <rect
            x={getX(0.0)}
            y={getY(1.0)}
            width={getX(0.3) - getX(0.0)}
            height={getY(0.2) - getY(1.0)}
            fill="#1e3a8a"
            opacity="0.25"
            rx="6"
          />
          {/* 3. Marginally Easy / Mastery Check (Bottom Right) */}
          <rect
            x={getX(0.3)}
            y={getY(0.2)}
            width={getX(1.0) - getX(0.3)}
            height={getY(-1.0) - getY(0.2)}
            fill="#0f172a"
            opacity="0.6"
            rx="6"
          />
          {/* 4. Revision Highly Urged / Misleading Question Zone (Bottom Left) */}
          <rect
            x={getX(0.0)}
            y={getY(0.2)}
            width={getX(0.3) - getX(0.0)}
            height={getY(-1.0) - getY(0.2)}
            fill="#7f1d1d"
            opacity="0.25"
            rx="6"
          />

          {/* Grid lines */}
          <line
            x1={getX(0.0)}
            y1={getY(0.0)}
            x2={getX(1.0)}
            y2={getY(0.0)}
            stroke="#1e293b"
            strokeDasharray="4"
          />
          <line
            x1={getX(0.0)}
            y1={getY(0.2)}
            stroke="#475569"
            x2={getX(1.0)}
            y2={getY(0.2)}
            strokeWidth="1.5"
            strokeDasharray="2"
          />
          <line
            x1={getX(0.3)}
            y1={getY(-1.0)}
            x2={getX(0.3)}
            y2={getY(1.0)}
            stroke="#334155"
            strokeDasharray="4"
          />
          <line
            x1={getX(0.8)}
            y1={getY(-1.0)}
            x2={getX(0.8)}
            y2={getY(1.0)}
            stroke="#334155"
            strokeDasharray="4"
          />

          {/* Quadrant Text Labels */}
          <text
            x={getX(0.65)}
            y={getY(0.8)}
            textAnchor="middle"
            className="text-[10px] font-bold fill-emerald-400 opacity-80"
          >
            Ideal Selection
          </text>
          <text
            x={getX(0.15)}
            y={getY(0.8)}
            textAnchor="middle"
            className="text-[10px] font-bold fill-blue-400 opacity-80"
          >
            Hard Differentiators
          </text>
          <text
            x={getX(0.15)}
            y={getY(-0.6)}
            textAnchor="middle"
            className="text-[10px] font-bold fill-rose-400 opacity-80"
          >
            Needs Revision
          </text>
          <text
            x={getX(0.65)}
            y={getY(-0.6)}
            textAnchor="middle"
            className="text-[10px] font-bold fill-slate-400 opacity-80"
          >
            Low Disc / Easy
          </text>

          {/* Axes */}
          <line
            x1={getX(0.0)}
            y1={getY(-1.0)}
            x2={getX(0.0)}
            y2={getY(1.0)}
            stroke="#475569"
            strokeWidth="1.5"
          />
          <line
            x1={getX(0.0)}
            y1={getY(-1.0)}
            x2={getX(1.0)}
            y2={getY(-1.0)}
            stroke="#475569"
            strokeWidth="1.5"
          />

          {/* Y Axis Tick Marks & Labels (-1.0 to 1.0) */}
          {[-1.0, -0.5, 0.0, 0.2, 0.5, 1.0].map((tick) => (
            <g key={`y-tick-${tick}`} className="text-[10px] font-mono fill-slate-400">
              <line
                x1={getX(0.0) - 4}
                y1={getY(tick)}
                x2={getX(0.0)}
                y2={getY(tick)}
                stroke="#475569"
                strokeWidth="1"
              />
              <text x={getX(0.0) - 8} y={getY(tick) + 3} textAnchor="end">
                {tick === 0.2 ? '0.2*' : tick.toFixed(1)}
              </text>
            </g>
          ))}

          {/* X Axis Tick Marks & Labels (0.0 to 1.0) */}
          {[0.0, 0.2, 0.3, 0.5, 0.8, 1.0].map((tick) => (
            <g key={`x-tick-${tick}`} className="text-[10px] font-mono fill-slate-400">
              <line
                x1={getX(tick)}
                y1={getY(-1.0)}
                x2={getX(tick)}
                y2={getY(-1.0) + 4}
                stroke="#475569"
                strokeWidth="1"
              />
              <text x={getX(tick)} y={getY(-1.0) + 16} textAnchor="middle">
                {tick.toFixed(1)}
              </text>
            </g>
          ))}

          {/* Axis Titles */}
          <text
            x={(width + padding.left - padding.right) / 2}
            y={height - 8}
            textAnchor="middle"
            className="text-xs font-bold fill-slate-300"
          >
            Difficulty Index (p-value, 0.0 = Hard, 1.0 = Easy)
          </text>
          
          <text
            transform={`rotate(-90, 16, ${(height + padding.top - padding.bottom) / 2})`}
            x="16"
            y={(height + padding.top - padding.bottom) / 2}
            textAnchor="middle"
            className="text-xs font-bold fill-slate-300"
          >
            Discrimination Index (D)
          </text>

          {/* Data Points */}
          {metrics.map((item) => {
            const cx = getX(item.difficultyIndex);
            const cy = getY(item.discriminationIndex);
            const isSelected = selectedId === item.questionId;
            const isFlagged = item.flagged;

            // Compute dot color
            let dotColor = "fill-teal-400 stroke-teal-600";
            if (isFlagged) {
              dotColor = "fill-rose-500 stroke-rose-900";
            } else if (item.difficultyIndex < 0.3) {
              dotColor = "fill-indigo-400 stroke-indigo-600"; // Hard but good
            } else if (item.difficultyIndex > 0.8) {
              dotColor = "fill-emerald-400 stroke-emerald-600"; // Easy but good
            }

            return (
              <g key={`item-point-${item.questionId}`} className="cursor-pointer">
                {/* Visual feedback outline when selected */}
                {isSelected && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r="13"
                    className="fill-transparent stroke-indigo-400 stroke-2 animate-pulse"
                  />
                )}
                {/* Secondary halo for warning dots */}
                {isFlagged && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r="10"
                    className="fill-rose-500/20 stroke-transparent"
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? "8" : "6"}
                  className={`${dotColor} transition-all duration-150 hover:scale-130`}
                  onClick={() => onSelectId(item.questionId)}
                  onMouseMove={(e) => handleMouseMove(item, e)}
                  onMouseLeave={handleMouseLeave}
                  strokeWidth="1.5"
                />
                <text
                  x={cx}
                  y={cy - (isSelected ? 16 : 11)}
                  textAnchor="middle"
                  className="text-[10px] font-mono font-black fill-white shadow-sm"
                >
                  {item.questionId}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Hover Tooltip Box */}
        {hoveredItem && (
          <div
            style={{
              position: 'absolute',
              left: `${tooltipPos.x + 16}px`,
              top: `${tooltipPos.y - 45}px`,
            }}
            className="pointer-events-none bg-slate-950 text-white text-xs px-4 py-3 rounded-lg shadow-2xl z-40 w-52 border border-slate-800"
          >
            <div className="font-bold flex items-center justify-between border-b border-slate-800 pb-2 mb-2">
              <span>Item {hoveredItem.questionId}</span>
              <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase ${hoveredItem.flagged ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                {hoveredItem.flagged ? 'Flagged' : 'Stable'}
              </span>
            </div>
            <div className="space-y-1 font-mono text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-400">Difficulty p:</span>
                <span className="font-bold text-white">{hoveredItem.difficultyIndex.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Discrim D:</span>
                <span className="font-bold text-white">{hoveredItem.discriminationIndex.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Pt-Biserial:</span>
                <span className="font-bold text-white">{hoveredItem.pointBiserial.toFixed(2)}</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-300 mt-2 truncate italic">
              {hoveredItem.questionText}
            </p>
          </div>
        )}
      </div>

      <div className="flex justify-center flex-wrap items-center gap-5 mt-4 text-xs text-slate-400 font-semibold">
        <div className="flex items-center gap-1.5">
          <span className="w-3" />
          <span className="w-3 h-3 bg-teal-400 border border-teal-600 rounded-full inline-block"></span>
          <span>Normal Stable</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 bg-indigo-400 border border-indigo-600 rounded-full inline-block"></span>
          <span>Hard/Excellent</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 bg-rose-500 border border-rose-700 rounded-full inline-block"></span>
          <span>Flagged/Urgent Review</span>
        </div>
      </div>
    </div>
  );
}

interface ScoreDistributionChartProps {
  stats: TestStatistics;
}

export function ScoreDistributionChart({ stats }: ScoreDistributionChartProps) {
  const [hoveredBucket, setHoveredBucket] = useState<{
    bucketLabel: string;
    students: string[];
    count: number;
  } | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const containerRef = useRef<SVGSVGElement | null>(null);

  const maxTicks = stats.itemCount;

  // Let's divide score distribution dynamically.
  // We can group scores by standard point thresholds or direct integer outputs.
  const histogramBuckets = useMemo(() => {
    if (maxTicks <= 0) return [];
    
    // For small testlets (< 15 items), count integer scores directly
    // For larger tests (> 15 items), pack scores into groups of 2, 5, or 10.
    let step = 1;
    if (maxTicks > 50) step = 10;
    else if (maxTicks > 25) step = 5;
    else if (maxTicks > 12) step = 2;

    const buckets: {
      min: number;
      max: number;
      label: string;
      students: string[];
      count: number;
    }[] = [];

    for (let point = 0; point <= maxTicks; point += step) {
      const min = point;
      const max = Math.min(maxTicks, point + step - 1);
      const label = min === max ? `${min}` : `${min}-${max}`;
      
      const bucketStudents = stats.studentScores
        .filter(s => s.score >= min && s.score <= max)
        .map(s => s.studentName);

      buckets.push({
        min,
        max,
        label,
        students: bucketStudents,
        count: bucketStudents.length
      });

      // Break if we've hit max questions
      if (max === maxTicks) break;
    }

    return buckets;
  }, [stats, maxTicks]);

  // Dimension details
  const width = 500;
  const height = 350;
  const padding = { top: 30, right: 30, bottom: 45, left: 45 };

  const maxCount = Math.max(1, ...histogramBuckets.map(b => b.count));
  const chartHeight = height - padding.top - padding.bottom;
  const chartWidth = width - padding.left - padding.right;
  const barWidth = histogramBuckets.length > 0 
    ? (chartWidth / histogramBuckets.length) * 0.85 
    : 10;
  const gap = histogramBuckets.length > 0 
    ? (chartWidth / histogramBuckets.length) * 0.15 
    : 2;

  const handleMouseMove = (bucket: typeof histogramBuckets[0], e: React.MouseEvent<SVGRectElement>) => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setHoveredBucket({
        bucketLabel: bucket.label,
        students: bucket.students,
        count: bucket.count
      });
      setTooltipPos({ x, y });
    }
  };

  return (
    <div className="bg-slate-900/90 p-6 rounded-xl border border-slate-800 shadow-xl flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-white text-base">Student Score Distribution</h3>
        <span className="text-xs text-slate-400 font-mono font-bold tracking-wider uppercase">Class Frequency</span>
      </div>

      <div className="relative flex-1 min-h-[300px] flex items-center justify-center">
        <svg
          ref={containerRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible select-none"
        >
          {/* Horizontal Grid lines */}
          {Array.from({ length: 5 }).map((_, idx) => {
            const gridVal = (maxCount / 4) * idx;
            const yPos = height - padding.bottom - (gridVal / maxCount) * chartHeight;
            return (
              <g key={`y-grid-${idx}`}>
                <line
                  x1={padding.left}
                  y1={yPos}
                  x2={width - padding.right}
                  y2={yPos}
                  stroke="#1e293b"
                  strokeWidth="1.5"
                />
                <text
                  x={padding.left - 10}
                  y={yPos + 4}
                  textAnchor="end"
                  className="text-[10px] font-mono font-bold fill-slate-400"
                >
                  {Math.round(gridVal)}
                </text>
              </g>
            );
          })}

          {/* Average Line Overlay */}
          {stats.meanScore > 0 && (
            <g>
              {/* Find proportional x for the mean */}
              {/* Interpolate mean among buckets */}
              {(() => {
                const maxRange = stats.itemCount;
                const ratio = stats.meanScore / maxRange;
                const xPos = padding.left + ratio * chartWidth;
                return (
                  <>
                    <line
                      x1={xPos}
                      y1={padding.top}
                      x2={xPos}
                      y2={height - padding.bottom}
                      stroke="#6366f1"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                    />
                    <text
                      x={xPos + 6}
                      y={padding.top + 12}
                      className="text-[10px] font-bold fill-indigo-300 font-mono"
                    >
                      Mean: {stats.meanScore.toFixed(2)}
                    </text>
                  </>
                );
              })()}
            </g>
          )}

          {/* Draw Bars */}
          {histogramBuckets.map((bucket, idx) => {
            const barHeight = (bucket.count / maxCount) * chartHeight;
            const xPos = padding.left + idx * (barWidth + gap) + gap / 2;
            const yPos = height - padding.bottom - barHeight;

            const isHovered = hoveredBucket?.bucketLabel === bucket.label;

            return (
              <g key={`bucket-bar-${idx}`}>
                <rect
                  x={xPos}
                  y={yPos}
                  width={barWidth}
                  height={barHeight}
                  className={`fill-indigo-500 rounded-t-sm cursor-pointer transition-all duration-150 ${isHovered ? 'fill-indigo-400 saturate-120' : 'opacity-85'}`}
                  rx="4"
                  onMouseMove={(e) => handleMouseMove(bucket, e)}
                  onMouseLeave={() => setHoveredBucket(null)}
                />
                {/* Score Bucket Labels on X Axis */}
                <text
                  x={xPos + barWidth / 2}
                  y={height - padding.bottom + 18}
                  textAnchor="middle"
                  className="text-[10px] font-mono font-bold fill-slate-400"
                >
                  {bucket.label}
                </text>
                {/* Print Count on top of bar if space permits */}
                {bucket.count > 0 && barHeight > 15 && (
                  <text
                    x={xPos + barWidth / 2}
                    y={yPos + 12}
                    textAnchor="middle"
                    className="text-[10px] font-black font-mono fill-white"
                  >
                    {bucket.count}
                  </text>
                )}
              </g>
            );
          })}

          {/* Axes lines */}
          <line
            x1={padding.left}
            y1={height - padding.bottom}
            x2={width - padding.right}
            y2={height - padding.bottom}
            stroke="#475569"
            strokeWidth="1.5"
          />
          <line
            x1={padding.left}
            y1={padding.top}
            x2={padding.left}
            y2={height - padding.bottom}
            stroke="#475569"
            strokeWidth="1.5"
          />

          {/* Labels */}
          <text
            x={(width + padding.left - padding.right) / 2}
            y={height - 8}
            textAnchor="middle"
            className="text-xs font-bold fill-slate-300"
          >
            Student Scores (Points out of {stats.itemCount})
          </text>
          
          <text
            transform={`rotate(-90, 11, ${(height + padding.top - padding.bottom) / 2})`}
            x="11"
            y={(height + padding.top - padding.bottom) / 2}
            textAnchor="middle"
            className="text-xs font-bold fill-slate-300"
          >
            Count of Students
          </text>
        </svg>

        {/* Hover Histogram Tooltip */}
        {hoveredBucket && (
          <div
            style={{
              position: 'absolute',
              left: `${tooltipPos.x + 12}px`,
              top: `${tooltipPos.y - 45}px`,
            }}
            className="pointer-events-none bg-slate-900 border border-slate-700 text-white text-[11px] px-3 py-2.5 rounded-lg shadow-lg z-40 w-48 max-h-48 overflow-hidden filter drop-shadow-md"
          >
            <div className="font-bold border-b border-gray-700 pb-1 mb-1.5 flex justify-between">
              <span>Score: {hoveredBucket.bucketLabel}</span>
              <span className="text-indigo-300 font-mono font-bold">{hoveredBucket.count} {hoveredBucket.count === 1 ? 'student' : 'students'}</span>
            </div>
            {hoveredBucket.count > 0 ? (
              <div className="space-y-0.5 text-gray-300 overflow-y-auto max-h-32 text-[10px]">
                {hoveredBucket.students.map((student, sIdx) => (
                  <div key={sIdx} className="truncate">• {student}</div>
                ))}
              </div>
            ) : (
              <div className="text-gray-500 italic text-[10px]">No students scored in this range</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
