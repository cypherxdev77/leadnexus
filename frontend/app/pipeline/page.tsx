"use client";

import { useState, useEffect, useRef } from "react";
import useSWR from "swr";
import { pipelineApi } from "@/lib/api";
import type { PipelineStatus, PaginatedResponse, ScrapeJob } from "@/lib/types";
import { statusToLabel } from "@/lib/theme";
import { formatDate } from "@/lib/utils";
import { T } from "@/lib/theme";
import { StatBlock, Btn, StatusPill } from "@/components/ui";
import { Icons } from "@/components/ui/icons";
import { AdminPageGate } from "@/components/admin/AdminPageGate";
import { useAdminPageAccess } from "@/hooks/useAdminPageAccess";

interface LogEntry {
  level: string;
  logger: string;
  message: string;
  timestamp: string;
}

const LEVEL_COLORS: Record<string, string> = {
  DEBUG: T.t3,
  INFO: T.blueText,
  WARNING: T.orangeText,
  ERROR: T.redText,
  CRITICAL: T.redText,
};

export default function PipelinePage() {
  const { phase, retry } = useAdminPageAccess();
  const { data: status, mutate: mutateStatus } = useSWR<PipelineStatus>(
    "pipeline-status",
    pipelineApi.status,
    { refreshInterval: 3000 }
  );
  const [jobStatusFilter, setJobStatusFilter] = useState<string>("");
  const { data: jobs, mutate: mutateJobs } = useSWR(
    ["pipeline-jobs", jobStatusFilter],
    () => pipelineApi.jobs({ status: jobStatusFilter || undefined, size: 100 }),
    { refreshInterval: status?.is_running ? 5000 : 0 }
  );

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const logsContainerRef = useRef<HTMLDivElement>(null);
  const wsRef        = useRef<WebSocket | null>(null);
  const retryTimer   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryDelay   = useRef(1000);   // ms, backoff exponentiel
  const destroyed    = useRef(false);

  useEffect(() => {
    const WS_URL = `${process.env.NEXT_PUBLIC_WS_URL ?? "wss://leadnexus.fr"}/ws/logs`;

    function connect() {
      if (destroyed.current) return;

      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        retryDelay.current = 1000; // reset backoff on success
      };

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === "ping") return; // keepalive serveur, on ignore
          if (msg.type === "log") {
            setLogs((prev) => {
              const next = [...prev, { ...msg.data, timestamp: msg.timestamp }];
              return next.slice(-500);
            });
          }
        } catch {}
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (destroyed.current) return;
        // Reconnexion avec backoff exponentiel (max 30s)
        const delay = retryDelay.current;
        retryDelay.current = Math.min(delay * 2, 30_000);
        retryTimer.current = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close(); // déclenche onclose → reconnect
      };
    }

    connect();

    // Reconnexion immédiate quand l'onglet redevient visible
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        if (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED) {
          if (retryTimer.current) clearTimeout(retryTimer.current);
          retryDelay.current = 1000;
          connect();
        }
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      destroyed.current = true;
      document.removeEventListener("visibilitychange", onVisible);
      if (retryTimer.current) clearTimeout(retryTimer.current);
      wsRef.current?.close();
    };
  }, []);

  // Autoscroll uniquement le conteneur des logs, pas la page
  useEffect(() => {
    if (autoScroll && logsContainerRef.current) {
      const el = logsContainerRef.current;
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [logs, autoScroll]);

  const handleScroll = () => {
    const el = logsContainerRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    setAutoScroll(atBottom);
  };

  const handleStart = async () => { await pipelineApi.start(); await mutateStatus(); await mutateJobs(); };
  const handleStop = async () => { await pipelineApi.stop(); await mutateStatus(); };

  const jobsData = jobs as PaginatedResponse<ScrapeJob> | undefined;
  const running = status?.is_running ?? false;

  return (
    <AdminPageGate phase={phase} onRetry={retry}>
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2.5">
        <div
          className="w-full sm:w-[200px] shrink-0 rounded-[10px] border p-4 transition-all"
          style={{
            background: running ? T.greenBg : T.bg2,
            borderColor: running ? T.green : T.b1,
          }}
        >
          <div
            className="text-[10px] font-bold uppercase tracking-wider mb-2"
            style={{ color: running ? T.green : T.t3 }}
          >
            Statut pipeline
          </div>
          <div className="flex items-center gap-2">
            <span
              className={running ? "animate-pulse-dot" : ""}
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: running ? T.greenText : T.t3,
                flexShrink: 0,
              }}
            />
            <span className="font-syne font-bold text-[17px]" style={{ color: running ? T.greenText : T.t2 }}>
              {running ? "Active" : "Inactive"}
            </span>
          </div>
          <div className="text-[11px] mt-1.5" style={{ color: running ? T.green : T.t3 }}>
            {running ? "Découverte en cours..." : "Arrêtée"}
          </div>
        </div>

        <StatBlock label="File d'attente" value={String(status?.queue_size ?? 0)} sub="URLs" mono />
        <StatBlock label="Sites découverts" value={String(status?.discovery?.discovered ?? 0)} accent={T.greenText} sub="Discovery" mono />
        <StatBlock label="Enqueuées" value={String(status?.discovery?.enqueued ?? 0)} accent={T.orangeText} sub="URLs" mono />
        <StatBlock label="Requêtes faites" value={String(status?.discovery?.queries_done ?? 0)} accent={T.blueText} sub="Aujourd'hui" mono />
      </div>

      <div className="flex gap-2">
        {running ? (
          <Btn variant="danger" onClick={handleStop} icon={Icons.stop}>Arrêter</Btn>
        ) : (
          <Btn variant="success" onClick={handleStart} icon={Icons.play}>Démarrer</Btn>
        )}
      </div>

      <div
        className="rounded-xl border overflow-hidden flex flex-col"
        style={{ background: "#080808", borderColor: T.b1 }}
      >
        <div
          className="px-4 py-2.5 border-b flex items-center gap-2"
          style={{ background: T.bg1, borderColor: T.b1 }}
        >
          <div className="flex gap-1">
            {["#3d2020", "#3d352a", "#203d2a"].map((c) => (
              <div key={c} className="w-2 h-2 rounded-full" style={{ background: c }} />
            ))}
          </div>
          <span className="font-mono text-[11px] flex-1 text-center" style={{ color: T.t3 }}>
            logs
          </span>
          {running && <span className="font-mono text-[10px]" style={{ color: T.greenText }}>● live</span>}
        </div>
        <div
          ref={logsContainerRef}
          onScroll={handleScroll}
          className="flex-1 min-h-[200px] max-h-80 overflow-y-auto px-4 py-3 font-mono text-[11.5px] leading-loose flex flex-col gap-0"
          style={{ background: "#080808" }}
        >
          {logs.length === 0 && (
            <p className="italic" style={{ color: T.t3 }}>
              {wsConnected ? "En attente de logs…" : "WebSocket déconnecté."}
            </p>
          )}
          {logs.map((log, i) => (
            <div key={i} className="flex gap-3">
              <span className="shrink-0 tabular-nums" style={{ color: T.t3 }}>
                {new Date(log.timestamp).toLocaleTimeString("fr-FR")}
              </span>
              <span className="shrink-0 min-w-[40px]" style={{ color: LEVEL_COLORS[log.level] ?? T.t2 }}>
                [{log.level}]
              </span>
              <span style={{ color: T.t2 }}>{log.message}</span>
            </div>
          ))}
          {running && (
            <div className="flex gap-3">
              <span style={{ color: T.t3 }}>{new Date().toLocaleTimeString("fr-FR")}</span>
              <span className="animate-blink" style={{ color: T.acc }}>▋</span>
            </div>
          )}
        </div>
      </div>

      <div
        className="rounded-xl border overflow-hidden"
        style={{ background: T.bg2, borderColor: T.b1 }}
      >
        <div
          className="px-5 py-3 border-b flex items-center justify-between flex-wrap gap-2"
          style={{ borderColor: T.b1 }}
        >
          <h3 className="font-syne font-bold text-[13px]" style={{ color: T.t1 }}>
            Jobs de scraping
            {jobsData && <span className="ml-2 font-normal text-sm" style={{ color: T.t3 }}>({jobsData.total})</span>}
          </h3>
          <select
            value={jobStatusFilter}
            onChange={(e) => setJobStatusFilter(e.target.value)}
            className="rounded-md border px-2 py-1.5 text-sm outline-none"
            style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
          >
            <option value="">Tous</option>
            {["pending", "running", "done", "failed"].map((s) => (
              <option key={s} value={s}>{statusToLabel(s)}</option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto">
        <table className="w-full text-sm" style={{ minWidth: 560 }}>
          <thead>
            <tr className="border-b" style={{ background: T.bg1, borderColor: T.b1 }}>
              {["URL", "Statut", "Tentatives", "Source", "Créé", "Terminé"].map((h) => (
                <th key={h} className="text-left px-4 py-2 text-xs font-semibold uppercase" style={{ color: T.t3 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1f1f1f]">
            {jobsData?.items.map((job) => (
              <tr key={job.id} className="hover:bg-white/[0.02]">
                <td className="px-4 py-2 max-w-xs">
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate block text-xs hover:opacity-90"
                    style={{ color: T.t2 }}
                  >
                    {job.url}
                  </a>
                </td>
                <td className="px-4 py-2">
                  <StatusPill status={job.status} />
                </td>
                <td className="px-4 py-2 font-mono" style={{ color: T.t3 }}>{job.attempts}</td>
                <td className="px-4 py-2 text-xs" style={{ color: T.t3 }}>{job.source ?? "—"}</td>
                <td className="px-4 py-2 text-xs font-mono" style={{ color: T.t3 }}>{formatDate(job.created_at)}</td>
                <td className="px-4 py-2 text-xs font-mono" style={{ color: T.t3 }}>{formatDate(job.completed_at)}</td>
              </tr>
            ))}
            {(!jobsData?.items?.length || jobsData.items.length === 0) && (
              <tr>
                <td colSpan={6} className="text-center py-8 text-sm" style={{ color: T.t3 }}>
                  Aucun job — démarrez le pipeline pour lancer le scraping
                </td>
              </tr>
            )}
          </tbody>
        </table>
        </div>{/* overflow-x-auto */}
      </div>
    </div>
    </AdminPageGate>
  );
}
