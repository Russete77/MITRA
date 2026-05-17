// ============================================================================
// MITRA Admin — Members Page
// ============================================================================
"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable } from "@/components/ui/DataTable";
import { adminApi } from "@/lib/admin-api";
import { SUBSCRIPTION_STATUS_BADGE } from "@/lib/constants";
import { formatDate, formatRelative } from "@/lib/utils";
import { Search, Plus, Filter, ScanFace, Download } from "lucide-react";
import type { Member } from "@/types";

export default function MembersPage() {
  const router = useRouter();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [faceFilter, setFaceFilter] = useState<"all" | "true" | "false">("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    const params: Record<string, string> = { page: String(page) };
    if (search) params.search = search;
    if (faceFilter !== "all") params.face_enrolled = faceFilter;

    const { data } = await adminApi<{ members: Member[]; total: number }>(
      "members",
      { params }
    );

    if (data) {
      setMembers(data.members);
      setTotal(data.total);
    }
    setLoading(false);
  }, [page, search, faceFilter]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); fetchMembers(); }, 400);
    return () => clearTimeout(t);
  }, [search]);

  const handleExportCSV = async () => {
    const supabase = (await import("@/lib/supabase")).createClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-api/members/export`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (!res.ok) return;

    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `membros_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const STATUS_BADGE = SUBSCRIPTION_STATUS_BADGE;

  const columns = [
    {
      key: "full_name",
      label: "Nome",
      render: (m: Member) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-mitra-primary/10 flex items-center justify-center text-sm font-bold text-mitra-primary">
            {m.full_name.charAt(0)}
          </div>
          <div>
            <p className="font-medium text-gray-900">{m.full_name}</p>
            <p className="text-xs text-gray-400">{m.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "plan_name",
      label: "Plano",
      render: (m: Member) => (
        <div>
          <p className="font-medium">{m.plan_name ?? "—"}</p>
          <span className={STATUS_BADGE[m.subscription_status ?? ""] ?? "badge-default"}>
            {m.subscription_status ?? "sem plano"}
          </span>
        </div>
      ),
    },
    {
      key: "face_enrolled",
      label: "Facial",
      render: (m: Member) => (
        <span className={m.face_enrolled ? "badge-success" : "badge-default"}>
          <ScanFace size={12} className="mr-1" />
          {m.face_enrolled ? "Ativo" : "Pendente"}
        </span>
      ),
    },
    {
      key: "total_checkins",
      label: "Check-ins",
      render: (m: Member) => (
        <span className="font-semibold text-gray-900">{m.total_checkins}</span>
      ),
    },
    {
      key: "last_checkin_at",
      label: "Último Check-in",
      render: (m: Member) =>
        m.last_checkin_at ? (
          <span className="text-sm text-gray-500">
            {formatRelative(m.last_checkin_at)}
          </span>
        ) : (
          <span className="text-gray-300">—</span>
        ),
    },
    {
      key: "created_at",
      label: "Membro desde",
      render: (m: Member) => (
        <span className="text-sm text-gray-500">{formatDate(m.created_at)}</span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Membros"
        description={`${total} membros cadastrados`}
        actions={
          <div className="flex gap-2">
            <button className="btn-outline flex items-center gap-2" onClick={handleExportCSV}>
              <Download size={16} />
              Exportar CSV
            </button>
            <button className="btn-primary flex items-center gap-2">
              <Plus size={16} />
              Novo Membro
            </button>
          </div>
        }
      />

      {/* Filtros */}
      <div className="flex items-center gap-3 mb-6">
        <div className="relative flex-1 max-w-sm">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            className="input pl-9"
            placeholder="Buscar por nome, e-mail ou CPF..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="input w-auto"
          value={faceFilter}
          onChange={(e) => {
            setFaceFilter(e.target.value as "all" | "true" | "false");
            setPage(1);
          }}
        >
          <option value="all">Todos</option>
          <option value="true">Com facial</option>
          <option value="false">Sem facial</option>
        </select>
      </div>

      {/* Tabela */}
      <DataTable
        columns={columns}
        data={members}
        keyField="id"
        loading={loading}
        onRowClick={(m) => router.push(`/members/${(m as unknown as Member).id}`)}
        emptyMessage="Nenhum membro encontrado."
      />

      {/* Paginação */}
      {total > 20 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-gray-500">
            Mostrando {(page - 1) * 20 + 1}–{Math.min(page * 20, total)} de{" "}
            {total}
          </p>
          <div className="flex gap-2">
            <button
              className="btn-outline text-sm"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              Anterior
            </button>
            <button
              className="btn-outline text-sm"
              disabled={page * 20 >= total}
              onClick={() => setPage(page + 1)}
            >
              Próximo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
