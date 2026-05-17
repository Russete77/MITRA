// ============================================================================
// MITRA Admin — Devices (Control iD) Page
// ============================================================================
"use client";

import { useEffect, useState, useCallback } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { adminApi } from "@/lib/admin-api";
import {
  Cpu,
  Wifi,
  WifiOff,
  RefreshCw,
  RotateCcw,
  Users,
  HardDrive,
  Clock,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import toast from "react-hot-toast";

interface DeviceExtended {
  id: string;
  gym_id: string;
  gym_name: string;
  serial_number: string;
  model: string;
  status: "online" | "offline";
  firmware_version: string;
  last_heartbeat: string;
  users_count: number;
  pending_sync: number;
  ip_address: string | null;
}

export default function DevicesPage() {
  const [devices, setDevices] = useState<DeviceExtended[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState<string | null>(null);

  const fetchDevices = useCallback(async () => {
    setLoading(true);
    const { data } = await adminApi<DeviceExtended[]>("devices");
    if (data) setDevices(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDevices();
    const interval = setInterval(fetchDevices, 30_000);
    return () => clearInterval(interval);
  }, [fetchDevices]);

  async function handleSync(deviceId: string) {
    setSyncing(deviceId);
    const { error } = await adminApi(`devices/${deviceId}/sync`, { method: "POST" });
    if (error) {
      toast.error(`Erro ao sincronizar: ${error}`);
    } else {
      toast.success("Sincronização iniciada");
      await fetchDevices();
    }
    setSyncing(null);
  }

  async function handleSyncAll() {
    setSyncing("all");
    const { error } = await adminApi("devices/sync-all", { method: "POST" });
    if (error) {
      toast.error(`Erro: ${error}`);
    } else {
      toast.success("Sincronização geral iniciada");
      await fetchDevices();
    }
    setSyncing(null);
  }

  const onlineCount = devices.filter((d) => d.status === "online").length;
  const offlineCount = devices.filter((d) => d.status === "offline").length;
  const totalUsers = devices.reduce((acc, d) => acc + d.users_count, 0);
  const totalPendingSync = devices.reduce((acc, d) => acc + d.pending_sync, 0);

  return (
    <div>
      <PageHeader
        title="Dispositivos Control iD"
        description="Monitoramento e sincronização dos terminais de acesso"
        actions={
          <div className="flex items-center gap-3">
            <button
              onClick={handleSyncAll}
              disabled={syncing === "all"}
              className="btn-primary flex items-center gap-2"
            >
              <RotateCcw size={16} className={syncing === "all" ? "animate-spin" : ""} />
              Sincronizar Todos
            </button>
            <button onClick={fetchDevices} className="btn-outline flex items-center gap-2">
              <RefreshCw size={16} />
              Atualizar
            </button>
          </div>
        }
      />

      {/* Status Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="kpi-card">
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
            <CheckCircle2 size={14} className="text-emerald-500" />
            Online
          </div>
          <p className="text-2xl font-bold text-emerald-600">{onlineCount}</p>
        </div>
        <div className="kpi-card">
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
            <AlertCircle size={14} className="text-red-500" />
            Offline
          </div>
          <p className="text-2xl font-bold text-red-600">{offlineCount}</p>
        </div>
        <div className="kpi-card">
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
            <Users size={14} />
            Usuários Cadastrados
          </div>
          <p className="text-2xl font-bold text-gray-900">{totalUsers}</p>
        </div>
        <div className="kpi-card">
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
            <RotateCcw size={14} />
            Pendentes de Sync
          </div>
          <p className="text-2xl font-bold text-amber-600">{totalPendingSync}</p>
        </div>
      </div>

      {/* Devices Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="card animate-pulse h-48" />
          ))}
        </div>
      ) : devices.length === 0 ? (
        <div className="card text-center py-12">
          <Cpu size={48} className="mx-auto text-gray-300 mb-3" />
          <p className="text-gray-500">Nenhum dispositivo registrado.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {devices.map((device) => {
            const isOnline = device.status === "online";
            const isSyncing = syncing === device.id;
            return (
              <div key={device.id} className="card">
                {/* Header */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-2.5 h-2.5 rounded-full ${
                        isOnline ? "bg-emerald-500" : "bg-red-500"
                      }`}
                    />
                    <h3 className="font-bold text-gray-900">{device.gym_name}</h3>
                  </div>
                  <div className="flex items-center gap-1">
                    {isOnline ? (
                      <Wifi size={14} className="text-emerald-500" />
                    ) : (
                      <WifiOff size={14} className="text-red-500" />
                    )}
                    <span className={isOnline ? "badge-success" : "badge-error"}>
                      {device.status}
                    </span>
                  </div>
                </div>

                {/* Details */}
                <div className="space-y-2 text-sm mb-4">
                  <div className="flex items-center justify-between text-gray-600">
                    <div className="flex items-center gap-2">
                      <HardDrive size={13} />
                      <span>Modelo</span>
                    </div>
                    <span className="font-medium text-gray-900">{device.model}</span>
                  </div>
                  <div className="flex items-center justify-between text-gray-600">
                    <div className="flex items-center gap-2">
                      <Cpu size={13} />
                      <span>Firmware</span>
                    </div>
                    <span className="font-medium text-gray-900">
                      {device.firmware_version || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-gray-600">
                    <div className="flex items-center gap-2">
                      <Users size={13} />
                      <span>Usuários</span>
                    </div>
                    <span className="font-medium text-gray-900">{device.users_count}</span>
                  </div>
                  <div className="flex items-center justify-between text-gray-600">
                    <div className="flex items-center gap-2">
                      <Clock size={13} />
                      <span>Heartbeat</span>
                    </div>
                    <span className="font-medium text-gray-900">
                      {device.last_heartbeat
                        ? new Date(device.last_heartbeat).toLocaleTimeString("pt-BR", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "—"}
                    </span>
                  </div>
                  {device.ip_address && (
                    <div className="flex items-center justify-between text-gray-600">
                      <span>IP</span>
                      <span className="font-mono text-xs text-gray-900">{device.ip_address}</span>
                    </div>
                  )}
                </div>

                {/* Pending Sync + Action */}
                <div className="flex items-center justify-between pt-3 border-t">
                  {device.pending_sync > 0 ? (
                    <span className="badge-warning text-xs">
                      {device.pending_sync} pendente{device.pending_sync > 1 ? "s" : ""}
                    </span>
                  ) : (
                    <span className="text-xs text-gray-400">Sincronizado</span>
                  )}
                  <button
                    onClick={() => handleSync(device.id)}
                    disabled={isSyncing || !isOnline}
                    className="btn-outline text-xs px-3 py-1.5 flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RotateCcw size={12} className={isSyncing ? "animate-spin" : ""} />
                    Sync
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
